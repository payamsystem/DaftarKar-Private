import type { AdChannel, Campaign, CampaignStatus, ID } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { CAMPAIGN_STATUS } from '@/domain/labels';
import { UserError } from '@/lib/errors';
import { assert, db, newId, now, optAmount, optDate, optText, requireText } from './base';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export interface ChannelInput {
  name: string;
  color?: string | null;
  isActive?: boolean;
  notes?: string;
  workspaceId?: string | null;
}

export async function createChannel(input: ChannelInput): Promise<AdChannel> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null); const name = requireText(input.name, 'نام کانال', 100);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.advertising_channels], workspaceId, command: 'channel.create', entityType: 'channel', entityId: id, payload: {}, baseRevisions: { channel: 0 }, payloadFromResult: (channel) => ({ channel }), mutate: async () => {
    assert(!(await d.advertising_channels.where('name').equals(name).first()), 'کانالی با این نام وجود دارد.'); const ts = now();
    const channel: AdChannel = { id, name, color: input.color ?? null, isActive: input.isActive ?? true, notes: optText(input.notes, 2000), order: await d.advertising_channels.count(), workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts };
    await d.advertising_channels.add(channel); return channel;
  } });
}

export async function updateChannel(id: ID, input: ChannelInput) {
  const d = db(); const before = await d.advertising_channels.get(id); assert(before, 'کانال تبلیغاتی پیدا نشد.'); const workspaceId = before.workspaceId ?? null; if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace کانال مجاز نیست.'); const name = requireText(input.name, 'نام کانال', 100);
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.advertising_channels], workspaceId, command: 'channel.update', entityType: 'channel', entityId: id, payload: {}, baseRevisions: { channel: before.serverRevision ?? 0 }, payloadFromResult: (channel) => ({ channel }), mutate: async () => { const current = await d.advertising_channels.get(id); assert(current, 'کانال تبلیغاتی پیدا نشد.'); const same = await d.advertising_channels.where('name').equals(name).first(); assert(!same || same.id === id, 'کانالی با این نام وجود دارد.'); const updated: AdChannel = { ...current, name, color: input.color ?? null, isActive: input.isActive ?? true, notes: optText(input.notes, 2000), updatedAt: now() }; await d.advertising_channels.put(updated); return updated; } });
}

/** Channels referenced by campaigns, leads or customers cannot be deleted — deactivate instead. */
export async function deleteChannel(id: ID) {
  const d = db();
  await d.transaction('rw', [d.advertising_channels, d.advertising_campaigns, d.leads, d.customers], async () => {
    const channel = await d.advertising_channels.get(id);
    assert(channel, 'کانال تبلیغاتی پیدا نشد.');
    assert(!(channel.workspaceId ?? null), 'حذف فیزیکی کانال همگام‌شده تا زمان پشتیبانی tombstone غیرفعال است؛ کانال را غیرفعال کنید.');
    const used =
      (await d.advertising_campaigns.where('channelId').equals(id).count()) +
      (await d.leads.where('sourceChannelId').equals(id).count()) +
      (await d.customers.where('sourceChannelId').equals(id).count());
    if (used) throw new UserError('این کانال در کمپین‌ها، سرنخ‌ها یا مشتریان استفاده شده است. به جای حذف، آن را غیرفعال کنید.');
    await d.advertising_channels.delete(id);
  });
}

export interface CampaignInput {
  name: string;
  channelId?: ID | null;
  startDate?: string | null;
  endDate?: string | null;
  budget?: number | null;
  goal?: string;
  notes?: string;
  resultNotes?: string;
  status?: CampaignStatus;
  workspaceId?: string | null;
}

async function validateCampaign(input: CampaignInput) {
  const status = input.status ?? 'active';
  assert(status in CAMPAIGN_STATUS, 'وضعیت کمپین نامعتبر است.');
  if (input.channelId) {
    const channel = await db().advertising_channels.get(input.channelId);
    assert(channel, 'کانال انتخاب‌شده وجود ندارد.');
    assert((channel.workspaceId ?? null) === (input.workspaceId ?? null), 'کانال کمپین باید متعلق به همان Workspace باشد.');
  }
  const startDate = optDate(input.startDate, 'تاریخ شروع');
  const endDate = optDate(input.endDate, 'تاریخ پایان');
  assert(!startDate || !endDate || endDate >= startDate, 'تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
  return {
    name: requireText(input.name, 'نام کمپین', 200),
    channelId: input.channelId || null,
    startDate,
    endDate,
    budget: optAmount(input.budget, 'بودجه'),
    goal: optText(input.goal, 1000),
    notes: optText(input.notes),
    resultNotes: optText(input.resultNotes),
    status,
  };
}

export async function createCampaign(input: CampaignInput): Promise<Campaign> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.advertising_channels, d.advertising_campaigns], workspaceId, command: 'campaign.create', entityType: 'campaign', entityId: id, payload: {}, baseRevisions: { campaign: 0 }, payloadFromResult: (campaign) => ({ campaign }), mutate: async () => { const ts = now(); const campaign: Campaign = { id, ...(await validateCampaign({ ...input, workspaceId })), workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null }; await d.advertising_campaigns.add(campaign); return campaign; } });
}

export async function updateCampaign(id: ID, input: CampaignInput) {
  const d = db(); const before = await d.advertising_campaigns.get(id); assert(before && !before.deletedAt, 'کمپین پیدا نشد.'); const workspaceId = before.workspaceId ?? null; if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace کمپین مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.advertising_channels, d.advertising_campaigns], workspaceId, command: 'campaign.update', entityType: 'campaign', entityId: id, payload: {}, baseRevisions: { campaign: before.serverRevision ?? 0 }, payloadFromResult: (campaign) => ({ campaign }), mutate: async () => { const current = await d.advertising_campaigns.get(id); assert(current && !current.deletedAt, 'کمپین پیدا نشد.'); const data = await validateCampaign({ ...input, workspaceId }); const updated: Campaign = { ...current, ...data, updatedAt: now() }; await d.advertising_campaigns.put(updated); return updated; } });
}
