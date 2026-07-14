const fs = require('fs');
const path = require('path');

const filePath = 'c:\\Users\\robbi\\Downloads\\senrei (1)\\src\\components\\CycleProgressRing.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replacements:
// 1. Container & borders
content = content.replace(/bg-slate-950\/40 p-3 rounded-2xl border border-slate-800\/60 backdrop-blur-md/g, 'bg-white p-3 rounded-2xl border border-slate-200 shadow-sm');
content = content.replace(/text-slate-800/g, 'text-slate-100'); // background circle

// 2. Active ring & texts
content = content.replace(/text-teal-400/g, 'text-emerald-800');
content = content.replace(/text-slate-100/g, 'text-slate-900');
content = content.replace(/text-slate-400/g, 'text-slate-500');

fs.writeFileSync(filePath, content, 'utf8');
console.log("CycleProgressRing.tsx reskinned successfully!");
