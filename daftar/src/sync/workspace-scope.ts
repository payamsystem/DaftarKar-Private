import { create } from 'zustand';

// Keep the v1 key so existing Notes workspace selection remains compatible.
const STORAGE_KEY = 'daftarkar.notes.active-workspace.v1';

function readWorkspaceId(): string | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value && value !== 'local' ? value : null;
  } catch {
    return null;
  }
}

interface NotesWorkspaceState {
  /** null is device-local scope; a string is the selected account Workspace for all business modules. */
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (workspaceId: string | null) => void;
}

/** Stores only the selected scope identifier, never credentials or tokens. */
export const useNotesWorkspace = create<NotesWorkspaceState>((set) => ({
  activeWorkspaceId: readWorkspaceId(),
  setActiveWorkspaceId: (workspaceId) => {
    try {
      localStorage.setItem(STORAGE_KEY, workspaceId ?? 'local');
    } catch {
      // Scope still changes in memory when browser storage is unavailable.
    }
    set({ activeWorkspaceId: workspaceId });
  },
}));

// Keep independently opened tabs on the same active Workspace scope.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    const value = event.key === null ? null : event.newValue;
    useNotesWorkspace.setState({
      activeWorkspaceId: value && value !== 'local' ? value : null,
    });
  });
}


/** Current explicitly selected account Workspace; null keeps new records device-local. */
export function getActiveWorkspaceId(): string | null {
  return useNotesWorkspace.getState().activeWorkspaceId;
}
