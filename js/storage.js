/************************************************************
 * LOCAL STORAGE PERSISTENCE
 * No backend, no account, no server. Everything lives in the
 * browser via localStorage. Supports save / load / reset /
 * export-to-JSON / import-from-JSON.
 ************************************************************/

const STORAGE_KEY = "evony-defense-planner:v1";

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    console.error("Could not save to localStorage", e);
    return false;
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error("Could not load from localStorage", e);
    return null;
  }
}

export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (e) {
    return false;
  }
}

export function exportStateAsFile(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "evony-defense-planner-config.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function importStateFromFile(file, onLoaded) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      onLoaded(parsed, null);
    } catch (err) {
      onLoaded(null, err);
    }
  };
  reader.readAsText(file);
}
