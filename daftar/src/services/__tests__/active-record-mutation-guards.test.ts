import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { todayISO } from '@/lib/dates';
import {
  createGrowthActivity,
  updateGrowthActivity,
  createGrowthGoal,
  incrementGoal,
  resolveGrowthActivity,
  setGrowthActivityActive,
  undoOccurrence,
  updateGrowthGoal,
} from '../growth';
import {
  createAiTool,
  createIdea,
  createNote,
  setIdeaStatus,
  toggleAiToolFavorite,
  toggleNotePinned,
  updateAiTool,
  updateIdea,
} from '../content';
import { createCampaign, createChannel, deleteChannel, updateCampaign, updateChannel } from '../marketing';

let db: DaftarDB;
const today = todayISO();
const recycledAt = '2026-01-01T00:00:00.000Z';

beforeEach(async () => {
  db = await freshDb();
});

describe('growth mutation guards', () => {
  it('rejects edits and reactivation of recycled activities', async () => {
    const activity = await createGrowthActivity({ title: 'فعالیت', frequency: 'daily', nextDueDate: today });
    await db.growth_activities.update(activity.id, { deletedAt: recycledAt });

    await expect(updateGrowthActivity(activity.id, { title: 'ویرایش', frequency: 'daily', nextDueDate: today })).rejects.toThrow('فعالیت پیدا نشد');
    await expect(setGrowthActivityActive(activity.id, true)).rejects.toThrow('فعالیت پیدا نشد');
    await expect(resolveGrowthActivity(activity.id)).rejects.toThrow('فعالیت پیدا نشد');
    expect((await db.growth_activities.get(activity.id))?.title).toBe('فعالیت');
    expect(await db.growth_occurrences.count()).toBe(0);
  });

  it('allows correcting history while keeping a recycled activity out of live scheduling', async () => {
    const activity = await createGrowthActivity({ title: 'فعالیت', frequency: 'weekly', nextDueDate: today });
    await resolveGrowthActivity(activity.id);
    const occurrence = (await db.growth_occurrences.toArray())[0];
    await db.growth_activities.update(activity.id, { deletedAt: recycledAt });

    await undoOccurrence(occurrence.id);
    expect(await db.growth_occurrences.get(occurrence.id)).toBeUndefined();
    expect(await db.growth_occurrences.count()).toBe(0);
    expect(await db.growth_activities.get(activity.id)).toMatchObject({ deletedAt: recycledAt, isActive: true, nextDueDate: today });
  });

  it('rejects invalid and inherited goal statuses', async () => {
    await expect(createGrowthGoal({ title: 'هدف نامعتبر', targetValue: 10, status: 'invalid' as never })).rejects.toThrow('وضعیت هدف نامعتبر');
    await expect(createGrowthGoal({ title: 'هدف نامعتبر', targetValue: 10, status: 'toString' as never })).rejects.toThrow('وضعیت هدف نامعتبر');
  });

  it('rejects updates and increments for recycled goals', async () => {
    const goal = await createGrowthGoal({ title: 'هدف', targetValue: 10 });
    await db.growth_goals.update(goal.id, { deletedAt: recycledAt });

    await expect(updateGrowthGoal(goal.id, { title: 'ویرایش', targetValue: 10 })).rejects.toThrow('هدف پیدا نشد');
    await expect(incrementGoal(goal.id, 1)).rejects.toThrow('هدف پیدا نشد');
    expect((await db.growth_goals.get(goal.id))?.currentValue).toBe(0);
  });
});

describe('content mutation guards', () => {
  it('rejects updates and invalid statuses for recycled ideas', async () => {
    const idea = await createIdea({ title: 'ایده' });
    await db.ideas.update(idea.id, { deletedAt: recycledAt });

    await expect(updateIdea(idea.id, { title: 'ویرایش' })).rejects.toThrow('ایده پیدا نشد');
    await expect(setIdeaStatus(idea.id, 'planned')).rejects.toThrow('ایده پیدا نشد');
    await expect(setIdeaStatus('missing-idea', 'planned')).rejects.toThrow('ایده پیدا نشد');
    await expect(setIdeaStatus(idea.id, 'not-a-status' as never)).rejects.toThrow('وضعیت ایده نامعتبر');
    await expect(setIdeaStatus(idea.id, 'toString' as never)).rejects.toThrow('وضعیت ایده نامعتبر');

    const activeIdea = await createIdea({ title: 'ایده فعال' });
    await expect(setIdeaStatus(activeIdea.id, 'planned')).resolves.toBeUndefined();
    await expect(setIdeaStatus(activeIdea.id, 'toString' as never)).rejects.toThrow('وضعیت ایده نامعتبر');
    await expect(updateIdea(activeIdea.id, { title: 'ویرایش', status: 'toString' as never })).rejects.toThrow('وضعیت ایده نامعتبر');
  });

  it('rejects updates and favorite toggles for recycled AI tools', async () => {
    const tool = await createAiTool({ name: 'ابزار', url: 'https://example.com' });
    await db.ai_tools.update(tool.id, { deletedAt: recycledAt });

    await expect(updateAiTool(tool.id, { name: 'ویرایش', url: 'https://example.com' })).rejects.toThrow('ابزار هوش مصنوعی پیدا نشد');
    await expect(toggleAiToolFavorite(tool.id)).rejects.toThrow('ابزار هوش مصنوعی پیدا نشد');
    expect((await db.ai_tools.get(tool.id))?.favorite).toBe(false);
  });

  it('rejects pin toggles for recycled notes', async () => {
    const note = await createNote({ title: 'یادداشت', content: 'متن' });
    await db.notes.update(note.id, { deletedAt: recycledAt });

    await expect(toggleNotePinned(note.id)).rejects.toThrow('یادداشت پیدا نشد');
    expect((await db.notes.get(note.id))?.pinned).toBe(false);
  });
});

describe('marketing mutation guards', () => {
  it('rejects updates and deletion for missing channels', async () => {
    const input = { name: 'کانال' };
    await expect(updateChannel('missing-channel', input)).rejects.toThrow('کانال تبلیغاتی پیدا نشد');
    await expect(deleteChannel('missing-channel')).rejects.toThrow('کانال تبلیغاتی پیدا نشد');
    expect(await db.advertising_channels.count()).toBeGreaterThan(0);
  });

  it('rejects updates for recycled campaigns and missing campaigns', async () => {
    const channel = await createChannel({ name: 'کانال تست' });
    const campaign = await createCampaign({ name: 'کمپین', channelId: channel.id });
    await db.advertising_campaigns.update(campaign.id, { deletedAt: recycledAt });
    const input = { name: 'ویرایش', channelId: channel.id };

    await expect(updateCampaign(campaign.id, input)).rejects.toThrow('کمپین پیدا نشد');
    await expect(updateCampaign('missing-campaign', input)).rejects.toThrow('کمپین پیدا نشد');
    expect((await db.advertising_campaigns.get(campaign.id))?.name).toBe('کمپین');
  });
});
