export function slug(text){
  return String(text ?? "")
    .replace(/[đĐ]/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function snake(text){
  return slug(String(text ?? "").replace(/([a-z0-9])([A-Z])/g, "$1_$2"));
}

export function roomIds(rooms){
  const taken = new Set();
  const ids = new Map();
  for (const room of rooms) {
    let base = slug(room.name) || `room_${room.id}`;
    if (!/^[a-z_]/.test(base)) base = `room_${base}`;
    let id = base;
    for (let index = 2; taken.has(id); index += 1) id = `${base}_${index}`;
    taken.add(id);
    ids.set(room.id, id);
  }
  return ids;
}

export function counter(){
  const counts = new Map();
  return (key) => {
    const next = (counts.get(key) ?? 0) + 1;
    counts.set(key, next);
    return `${key}_${next}`;
  };
}
