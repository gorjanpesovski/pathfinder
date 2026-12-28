export function listEditsOf(state){
  const data = state ? JSON.parse(state) : null;
  return Array.isArray(data) ? [] : data?.listEdits ?? [];
}

export function createHistory(ctx){
  function restore(state, before){
    if (state === null) return;
    const data = JSON.parse(state);
    ctx.shapes = Array.isArray(data) ? data : data.shapes;
    if (!Array.isArray(data)) ctx.replayListEdits(before, data.listEdits);
    ctx.draft = null;
  }

  function redo(){
    const before = listEditsOf(ctx.history.present);
    restore(ctx.history.redo(), before);
  }

  function undo(){
    const before = listEditsOf(ctx.history.present);
    restore(ctx.history.undo(), before);
  }

  return { restore, redo, undo };
}
