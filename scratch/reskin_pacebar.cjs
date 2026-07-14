const fs = require('fs');
const path = require('path');

const filePath = 'c:\\Users\\robbi\\Downloads\\senrei (1)\\src\\components\\PaceBar.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replacements:
// 1. Container & wrappers
content = content.replace(/bg-slate-900\/40 rounded-3xl border border-slate-800\/80 backdrop-blur-md/g, 'bg-white rounded-2xl border border-slate-200 shadow-sm');
content = content.replace(/bg-slate-950\/20 p-3\.5 rounded-2xl border border-slate-800\/40/g, 'bg-slate-50 p-3.5 rounded-2xl border border-slate-150');
content = content.replace(/bg-slate-950/g, 'bg-slate-100');
content = content.replace(/border-slate-800\/50/g, 'border-slate-200');

// 2. Texts
content = content.replace(/text-slate-100/g, 'text-slate-900');
content = content.replace(/text-slate-300/g, 'text-slate-700');
content = content.replace(/text-slate-400/g, 'text-slate-550');
content = content.replace(/text-slate-500/g, 'text-slate-500');

// 3. Tabungan card styling
content = content.replace(/bg-teal-950\/10 p-3\.5 rounded-2xl border border-teal-500\/15/g, 'bg-emerald-50\/50 p-3.5 rounded-2xl border border-emerald-150');
content = content.replace(/text-teal-300/g, 'text-emerald-800');
content = content.replace(/text-teal-400/g, 'text-emerald-800');
content = content.replace(/bg-teal-500\/10 text-teal-300 border border-teal-500\/20/g, 'bg-emerald-100 text-emerald-850 border border-emerald-250');
content = content.replace(/bg-gradient-to-r from-teal-500 to-cyan-400 shadow-\[0_0_6px_rgba\(20,184,166,0\.3\)\]/g, 'bg-emerald-800');

// 4. Status configurations (safe, warn, over)
content = content.replace(/text-emerald-400/g, 'text-emerald-700');
content = content.replace(/bg-emerald-500\/10 border-emerald-500\/20/g, 'bg-emerald-50 border-emerald-100 text-emerald-800');
content = content.replace(/bg-emerald-500/g, 'bg-emerald-800');

content = content.replace(/text-rose-400/g, 'text-rose-600');
content = content.replace(/bg-rose-500\/10 border-rose-500\/20/g, 'bg-rose-50 border-rose-100 text-rose-700');
content = content.replace(/bg-rose-500 shadow-\[0_0_8px_rgba\(244,63,94,0\.4\)\]/g, 'bg-rose-600');

content = content.replace(/text-amber-400/g, 'text-amber-700');
content = content.replace(/bg-amber-500\/10 border-amber-500\/20/g, 'bg-amber-50 border-amber-100 text-amber-800');
content = content.replace(/bg-amber-500/g, 'bg-amber-600');

fs.writeFileSync(filePath, content, 'utf8');
console.log("PaceBar.tsx reskinned successfully!");
