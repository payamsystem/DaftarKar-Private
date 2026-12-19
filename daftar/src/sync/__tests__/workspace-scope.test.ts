import { beforeEach, describe, expect, it } from 'vitest';
import { useNotesWorkspace } from '../workspace-scope';

describe('active Notes workspace scope', () => {
  beforeEach(() => {
    localStorage.clear();
    useNotesWorkspace.getState().setActiveWorkspaceId(null);
  });

  it('persists only the selected scope identifier, never credentials', () => {
    useNotesWorkspace.getState().setActiveWorkspaceId('workspace-a');
    expect(useNotesWorkspace.getState().activeWorkspaceId).toBe('workspace-a');
    expect(localStorage.getItem('daftarkar.notes.active-workspace.v1')).toBe('workspace-a');
    useNotesWorkspace.getState().setActiveWorkspaceId(null);
    expect(localStorage.getItem('daftarkar.notes.active-workspace.v1')).toBe('local');
  });

  it('updates the active scope when another tab changes the selection', () => {
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'daftarkar.notes.active-workspace.v1',
      newValue: 'workspace-b',
    }));
    expect(useNotesWorkspace.getState().activeWorkspaceId).toBe('workspace-b');
  });

  it('returns to local-only scope when the shared preference is cleared', () => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'daftarkar.notes.active-workspace.v1', newValue: null }));
    expect(useNotesWorkspace.getState().activeWorkspaceId).toBeNull();
  });
});
