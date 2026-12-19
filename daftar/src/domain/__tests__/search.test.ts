import { describe, expect, it } from 'vitest';
import { globalSearch } from '../search';

const note = (id: string, workspaceId: string | null, title: string) => ({
  id, workspaceId, title, content: 'متن محرمانه', tags: ['آزمایش'], deletedAt: null,
});

describe('workspace-scoped global Notes search', () => {
  const data = {
    customers: [], leads: [], projects: [], tasks: [], transactions: [], ideas: [],
    ai_tools: [], notes: [note('local', null, 'یادداشت محلی'), note('workspace-a', 'workspace-a', 'یادداشت الف'), note('workspace-b', 'workspace-b', 'یادداشت ب')],
    reminders: [], categories: [], accounts: [],
  } as unknown as Parameters<typeof globalSearch>[0];

  it('returns only local-only Notes in the local scope', () => {
    expect(globalSearch(data, 'محرمانه', 6, null).notes.map((item) => item.id)).toEqual(['local']);
  });

  it('returns only Notes bound to the selected workspace', () => {
    expect(globalSearch(data, 'محرمانه', 6, 'workspace-a').notes.map((item) => item.id)).toEqual(['workspace-a']);
  });

  it('never mixes notes from different workspaces', () => {
    expect(globalSearch(data, 'محرمانه', 6, 'workspace-b').notes.map((item) => item.id)).toEqual(['workspace-b']);
  });
});
