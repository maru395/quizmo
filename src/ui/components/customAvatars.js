const ANIMALS = Object.freeze({
  cat: { label: 'Cat', fur: '#d8b487', ear: '#e9a9a1', muzzle: '#f6e8da', extra: '' },
  fox: { label: 'Fox', fur: '#e88b52', ear: '#f2b78d', muzzle: '#fff0df', extra: '<path d="M54 89 Q100 116 146 89 Q139 141 100 150 Q61 141 54 89" fill="#fff0df"/>' },
  bear: { label: 'Bear', fur: '#b98769', ear: '#e3b9a3', muzzle: '#f2d9c7', extra: '' },
  bunny: { label: 'Bunny', fur: '#e9dfe0', ear: '#edb9bf', muzzle: '#fbf3f2', extra: '<ellipse cx="78" cy="35" rx="15" ry="31" fill="#e9dfe0"/><ellipse cx="122" cy="35" rx="15" ry="31" fill="#e9dfe0"/><ellipse cx="78" cy="36" rx="7" ry="21" fill="#edb9bf"/><ellipse cx="122" cy="36" rx="7" ry="21" fill="#edb9bf"/>' },
  panda: { label: 'Panda', fur: '#f2eee8', ear: '#343438', muzzle: '#fffaf2', extra: '<circle cx="67" cy="82" r="15" fill="#343438"/><circle cx="133" cy="82" r="15" fill="#343438"/>' },
  frog: { label: 'Frog', fur: '#91b879', ear: '#a9cc8c', muzzle: '#d7e8c8', extra: '<circle cx="74" cy="49" r="23" fill="#91b879"/><circle cx="126" cy="49" r="23" fill="#91b879"/>' },
  dog: { label: 'Puppy', fur: '#d3a66f', ear: '#ad7d5b', muzzle: '#f2dfc8', extra: '<ellipse cx="50" cy="77" rx="17" ry="31" fill="#ad7d5b"/><ellipse cx="150" cy="77" rx="17" ry="31" fill="#ad7d5b"/>' },
  owl: { label: 'Owl', fur: '#bd927c', ear: '#d6ad96', muzzle: '#f6e5c9', extra: '<path d="M58 49 L69 25 L86 48 M142 49 L131 25 L114 48" fill="#bd927c"/>' },
});

const keyFor = (uid) => `quizmo.avatar.webp.${String(uid || 'local').replace(/[^a-zA-Z0-9_-]/g, '_')}`;

export const customAnimalChoices = () => Object.entries(ANIMALS).map(([id, a]) => ({ id, label: a.label, preview: `data:image/svg+xml,${encodeURIComponent(animalSvg(id))}` }));

export function getCustomAvatar(uid) {
  try { return localStorage.getItem(keyFor(uid)) || ''; } catch { return ''; }
}

export function removeCustomAvatar(uid) {
  try { localStorage.removeItem(keyFor(uid)); } catch { /* private browsing may disable storage */ }
}

export async function saveAnimalAvatar(uid, animal) {
  if (!ANIMALS[animal]) throw new Error('Choose one of the animal avatars.');
  const blob = await sourceToWebp(new Blob([animalSvg(animal)], { type: 'image/svg+xml' }));
  return save(uid, blob);
}

export async function saveImportedAvatar(uid, file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const scale = Math.min(512 / image.naturalWidth, 512 / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.clearRect(0, 0, 512, 512);
    ctx.drawImage(image, (512 - w) / 2, (512 - h) / 2, w, h);
    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => b?.type === 'image/webp' ? resolve(b) : reject(new Error('This browser cannot save WebP images.')), 'image/webp', .84));
    return await save(uid, blob);
  } finally { URL.revokeObjectURL(url); }
}

function save(uid, blob) {
  const reader = new FileReader();
  // Keep this synchronous-looking helper safe across storage quotas.
  return new Promise((resolve, reject) => {
    reader.onload = () => {
      try { localStorage.setItem(keyFor(uid), reader.result); resolve(reader.result); }
      catch { reject(new Error('The avatar was converted, but this browser has no room to save it.')); }
    };
    reader.onerror = () => reject(new Error('The avatar could not be saved.'));
    reader.readAsDataURL(blob);
  });
}

function animalSvg(id) {
  const a = ANIMALS[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <rect width="200" height="200" rx="100" fill="#efe6da"/>
    <circle cx="100" cy="105" r="62" fill="${a.fur}"/>
    <circle cx="57" cy="63" r="24" fill="${a.fur}"/><circle cx="143" cy="63" r="24" fill="${a.fur}"/>
    <circle cx="57" cy="63" r="12" fill="${a.ear}"/><circle cx="143" cy="63" r="12" fill="${a.ear}"/>
    ${a.extra}
    <ellipse cx="100" cy="122" rx="36" ry="25" fill="${a.muzzle}"/>
    <circle cx="78" cy="98" r="5" fill="#302a2a"/><circle cx="122" cy="98" r="5" fill="#302a2a"/>
    <ellipse cx="100" cy="116" rx="7" ry="5" fill="#493737"/>
    <path d="M100 121 Q94 132 86 127 M100 121 Q106 132 114 127" fill="none" stroke="#493737" stroke-width="3" stroke-linecap="round"/>
    <circle cx="63" cy="119" r="7" fill="#e7a39b" opacity=".7"/><circle cx="137" cy="119" r="7" fill="#e7a39b" opacity=".7"/>
  </svg>`;
}

function sourceToWebp(source) {
  return loadImage(URL.createObjectURL(source)).then((image) => new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    canvas.getContext('2d').drawImage(image, 0, 0, 512, 512);
    canvas.toBlob((blob) => blob?.type === 'image/webp' ? resolve(blob) : reject(new Error('This browser cannot save WebP images.')), 'image/webp', .88);
  }));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(src); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(src); reject(new Error('This image could not be opened.')); };
    image.src = src;
  });
}
