const fs = require('fs');
const path = require('path');

const filePath = 'c:\\Users\\robbi\\Downloads\\senrei (1)\\src\\components\\StageUnlockModal.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replacements:
// 1. Overlay and backgrounds
content = content.replace(/bg-slate-950\/80 backdrop-blur-sm/g, 'bg-slate-900/40 backdrop-blur-md');
content = content.replace(/bg-slate-900 border border-teal-500\/30 p-6 shadow-2xl z-10/g, 'bg-white border border-slate-200 p-6 shadow-xl z-10 rounded-2xl');
content = content.replace(/bg-\[radial-gradient\(ellipse_at_center,_var\(--tw-gradient-stops\)\)\] from-teal-500 via-slate-900 to-slate-950/g, 'bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-emerald-50 via-white to-white');
content = content.replace(/bg-slate-950\/40 text-slate-400 hover:text-slate-100 border border-slate-800/g, 'bg-slate-50 text-slate-400 hover:text-slate-655 border border-slate-200');

// 2. Trophy & Header
content = content.replace(/bg-teal-500\/10 border-2 border-teal-400\/30 text-teal-400 mb-4/g, 'bg-emerald-50 border-2 border-emerald-100 text-emerald-800 mb-4');
content = content.replace(/Award className="h-10 w-10 fill-teal-500\/20"/g, 'Award className="h-10 w-10 fill-emerald-100"');
content = content.replace(/text-white/g, 'text-slate-900');
content = content.replace(/text-teal-400/g, 'text-emerald-800');

// 3. Stats card
content = content.replace(/bg-slate-950\/40 p-4 rounded-2xl border border-slate-800\/80 text-center/g, 'bg-slate-50 p-4 rounded-2xl border border-slate-150 text-center');
content = content.replace(/text-slate-400/g, 'text-slate-600');
content = content.replace(/text-slate-200/g, 'text-slate-900 font-extrabold');

// 4. Next stage card
content = content.replace(/bg-slate-800\/40 p-3 rounded-2xl border border-slate-700\/50/g, 'bg-slate-50 p-3 rounded-2xl border border-slate-150');
content = content.replace(/bg-teal-500\/10 text-teal-400/g, 'bg-emerald-50 text-emerald-800');
content = content.replace(/text-slate-100/g, 'text-slate-800');
content = content.replace(/text-slate-400/g, 'text-slate-500');
content = content.replace(/text-teal-400/g, 'text-emerald-800');

// 5. Sandwich gen warning
content = content.replace(/bg-amber-950\/20 border border-amber-500\/30/g, 'bg-amber-50 border border-amber-100');
content = content.replace(/text-amber-400/g, 'text-amber-805');
content = content.replace(/text-slate-300/g, 'text-slate-650');
content = content.replace(/text-slate-500/g, 'text-slate-450');

// 6. Action button
content = content.replace(/bg-teal-500 text-slate-950 hover:bg-teal-400 shadow-lg shadow-teal-500\/10/g, 'bg-emerald-800 text-white hover:bg-emerald-700 shadow-sm');
content = content.replace(/bg-teal-500 text-slate-950/g, 'bg-emerald-800 text-white');

fs.writeFileSync(filePath, content, 'utf8');
console.log("StageUnlockModal.tsx reskinned successfully!");
