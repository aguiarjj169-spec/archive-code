import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const DEFAULT_MAX_SCAN = 64 * 1024 * 1024; // 64MB scan cap (perf-safe)
const HASH_CHUNK = 1024 * 1024; // 1MB
const SUSPICIOUS_API = new Set([
    "IsDebuggerPresent", "CheckRemoteDebuggerPresent", "NtQueryInformationProcess",
    "NtSetInformationThread", "ZwQueryInformationProcess", "QueryPerformanceCounter",
    "GetTickCount", "GetTickCount64", "OutputDebugStringA", "OutputDebugStringW",
    "AddVectoredExceptionHandler", "RaiseException", "VirtualProtect", "VirtualAlloc",
    "VirtualAllocEx", "WriteProcessMemory", "ReadProcessMemory", "CreateRemoteThread",
    "NtProtectVirtualMemory", "CreateProcessA", "CreateProcessW", "LoadLibraryA",
    "LoadLibraryW", "GetProcAddress", "WinExec", "ShellExecuteA", "ShellExecuteW",
    "RegOpenKeyExA", "RegOpenKeyExW", "RegSetValueExA", "RegSetValueExW",
    "RegQueryValueExA", "RegQueryValueExW", "InternetOpenA", "InternetOpenW",
    "InternetOpenUrlA", "InternetOpenUrlW", "HttpSendRequestA", "HttpSendRequestW",
    "WinHttpOpen", "WinHttpConnect", "WinHttpSendRequest", "WinHttpReceiveResponse",
    "socket", "connect", "send", "recv", "WSAStartup",
    "CreateFileA", "CreateFileW", "DeviceIoControl", "CryptProtectData", "CryptUnprotectData",
    "GetVolumeInformationA", "GetVolumeInformationW", "GetAdaptersInfo", "GetComputerNameA",
    "CreateMutexA", "OpenMutexA", "NtQuerySystemInformation"
]);
const LICENSE_HINTS = [
    "license", "licence", "serial", "keygen", "activate", "activation", "trial",
    "expired", "expire", "register", "registration", "unlock", "premium", "hwid",
    "machine id", "invalid key", "valid key", "product key", "subscription", "auth",
    "token", "login", "password", "patch", "crack", "protected by", "themida", "vmprotect",
    "denuvo", "steam_api", "drm", "entitlement", "signature", "integrity", "tamper"
];
export async function hashFileFull(filePath) {
    return new Promise((resolve, reject) => {
        const h256 = crypto.createHash("sha256");
        const hmd5 = crypto.createHash("md5");
        let bytes = 0;
        const rs = fs.createReadStream(filePath, { highWaterMark: HASH_CHUNK });
        rs.on("data", (chunk) => {
            const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += b.length;
            h256.update(b);
            hmd5.update(b);
        });
        rs.on("error", reject);
        rs.on("end", () => resolve({ sha256: h256.digest("hex"), md5: hmd5.digest("hex"), bytes }));
    });
}
export function entropy(buf) {
    if (!buf.length)
        return 0;
    const freq = new Array(256).fill(0);
    for (let i = 0; i < buf.length; i++)
        freq[buf[i]]++;
    let e = 0;
    for (let i = 0; i < 256; i++) {
        if (!freq[i])
            continue;
        const p = freq[i] / buf.length;
        e -= p * Math.log2(p);
    }
    return Number(e.toFixed(4));
}
function readAsciiStrings(buf, minLen = 4, maxCount = 4000) {
    const out = [];
    let cur = [];
    for (let i = 0; i < buf.length; i++) {
        const b = buf[i];
        if (b >= 0x20 && b <= 0x7e) {
            cur.push(b);
        }
        else {
            if (cur.length >= minLen) {
                out.push(Buffer.from(cur).toString("latin1"));
                if (out.length >= maxCount)
                    return out;
            }
            cur = [];
        }
    }
    if (cur.length >= minLen && out.length < maxCount)
        out.push(Buffer.from(cur).toString("latin1"));
    return out;
}
function readUtf16LeStrings(buf, minLen = 4, maxCount = 2000) {
    const out = [];
    let cur = [];
    for (let i = 0; i + 1 < buf.length; i += 2) {
        const code = buf.readUInt16LE(i);
        if (code >= 0x20 && code <= 0x7e) {
            cur.push(String.fromCharCode(code));
        }
        else {
            if (cur.length >= minLen) {
                out.push(cur.join(""));
                if (out.length >= maxCount)
                    return out;
            }
            cur = [];
        }
    }
    if (cur.length >= minLen && out.length < maxCount)
        out.push(cur.join(""));
    return out;
}
function u16(buf, off) { return off + 2 <= buf.length ? buf.readUInt16LE(off) : 0; }
function u32(buf, off) { return off + 4 <= buf.length ? buf.readUInt32LE(off) : 0; }
function u64(buf, off) { return off + 8 <= buf.length ? buf.readBigUInt64LE(off) : 0n; }
function safeAscii(buf, start, len) {
    if (start < 0 || start + len > buf.length)
        return "";
    return buf.subarray(start, start + len).toString("latin1").replace(/\0+$/g, "");
}
function rvaToOffset(rva, sections) {
    for (const s of sections) {
        const size = Math.max(s.virtualSize, s.rawSize);
        if (rva >= s.virtualAddress && rva < s.virtualAddress + size) {
            const delta = rva - s.virtualAddress;
            const off = s.rawPointer + delta;
            if (off >= 0)
                return off;
        }
    }
    return null;
}
function detectKind(buf, filePath) {
    if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a)
        return "pe";
    if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46)
        return "elf";
    const sig = buf.length >= 4 ? buf.readUInt32BE(0) : 0;
    if ([0xfeedface, 0xfeedfacf, 0xcafebabe, 0xcefaedfe, 0xcffaedfe].includes(sig))
        return "mach-o";
    if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
        if (filePath.toLowerCase().endsWith(".apk") || filePath.toLowerCase().endsWith(".jar"))
            return "apk/zip";
        return "apk/zip";
    }
    const sample = buf.subarray(0, Math.min(buf.length, 1024));
    let printable = 0;
    for (const b of sample)
        if ((b >= 0x20 && b <= 0x7e) || b === 9 || b === 10 || b === 13)
            printable++;
    if (sample.length && printable / sample.length > 0.85)
        return "text";
    return "unknown";
}
function subsystemName(v) {
    const map = {
        1: "native", 2: "windows-gui", 3: "windows-cui", 5: "os2-cui", 7: "posix-cui",
        9: "windows-ce-gui", 10: "efi-app", 14: "xbox", 16: "boot-app"
    };
    return map[v] || `unknown(${v})`;
}
function parsePe(buf, _filePath) {
    const notes = [];
    const sections = [];
    const imports = [];
    const exportNames = [];
    if (buf.length < 0x40)
        return { notes: ["PE header truncado"], sections, imports, exportNames };
    const peOff = u32(buf, 0x3c);
    if (peOff + 4 > buf.length || buf.toString("ascii", peOff, peOff + 4) !== "PE\0\0") {
        return { notes: ["Assinatura PE invalida"], sections, imports, exportNames };
    }
    const coff = peOff + 4;
    const numberOfSections = u16(buf, coff + 2);
    const optSize = u16(buf, coff + 16);
    const opt = coff + 20;
    const magic = u16(buf, opt);
    let arch = "unknown";
    let imageBase = "";
    let entryPoint = 0;
    let subsystem;
    let dataDirsOff = 0;
    let dataDirCount = 0;
    if (magic === 0x10b) {
        arch = "x86";
        entryPoint = u32(buf, opt + 16);
        imageBase = "0x" + u32(buf, opt + 28).toString(16);
        subsystem = subsystemName(u16(buf, opt + 68));
        dataDirCount = u32(buf, opt + 92);
        dataDirsOff = opt + 96;
    }
    else if (magic === 0x20b) {
        arch = "x64";
        entryPoint = u32(buf, opt + 16);
        imageBase = "0x" + u64(buf, opt + 24).toString(16);
        subsystem = subsystemName(u16(buf, opt + 68));
        dataDirCount = u32(buf, opt + 108);
        dataDirsOff = opt + 112;
    }
    else {
        notes.push(`Magic PE desconhecido: 0x${magic.toString(16)}`);
    }
    const sectOff = opt + optSize;
    for (let i = 0; i < numberOfSections; i++) {
        const off = sectOff + i * 40;
        if (off + 40 > buf.length) {
            notes.push("Tabela de sections truncada");
            break;
        }
        const name = safeAscii(buf, off, 8) || `(sec${i})`;
        const virtualSize = u32(buf, off + 8);
        const virtualAddress = u32(buf, off + 12);
        const rawSize = u32(buf, off + 16);
        const rawPointer = u32(buf, off + 20);
        const characteristics = u32(buf, off + 36);
        const sliceStart = Math.max(0, Math.min(buf.length, rawPointer));
        const sliceEnd = Math.max(sliceStart, Math.min(buf.length, rawPointer + rawSize));
        const secBuf = buf.subarray(sliceStart, sliceEnd);
        sections.push({
            name, virtualSize, virtualAddress, rawSize, rawPointer, characteristics,
            entropy: entropy(secBuf)
        });
    }
    const getDir = (index) => {
        if (dataDirCount <= index)
            return null;
        const off = dataDirsOff + index * 8;
        if (off + 8 > buf.length)
            return null;
        return { rva: u32(buf, off), size: u32(buf, off + 4) };
    };
    const exportDir = getDir(0);
    if (exportDir && exportDir.rva) {
        const expOff = rvaToOffset(exportDir.rva, sections);
        if (expOff !== null && expOff + 40 <= buf.length) {
            const nameCount = u32(buf, expOff + 24);
            const namesRva = u32(buf, expOff + 32);
            const namesOff = rvaToOffset(namesRva, sections);
            if (namesOff !== null) {
                for (let i = 0; i < Math.min(nameCount, 2000); i++) {
                    const nameRvaOff = namesOff + i * 4;
                    if (nameRvaOff + 4 > buf.length)
                        break;
                    const fnRva = u32(buf, nameRvaOff);
                    const fnOff = rvaToOffset(fnRva, sections);
                    if (fnOff === null || fnOff >= buf.length)
                        continue;
                    const end = buf.indexOf(0, fnOff);
                    const name = buf.toString("latin1", fnOff, Math.min(end === -1 ? fnOff + 256 : end, buf.length));
                    if (name)
                        exportNames.push(name);
                }
            }
        }
    }
    const importDir = getDir(1);
    if (importDir && importDir.rva) {
        const impOff = rvaToOffset(importDir.rva, sections);
        if (impOff !== null) {
            for (let i = 0; i < 4096; i++) {
                const desc = impOff + i * 20;
                if (desc + 20 > buf.length)
                    break;
                const oft = u32(buf, desc);
                const nameRva = u32(buf, desc + 12);
                const ft = u32(buf, desc + 16);
                if (oft === 0 && nameRva === 0 && ft === 0)
                    break;
                const dllNameOff = rvaToOffset(nameRva, sections);
                if (dllNameOff === null || dllNameOff >= buf.length)
                    continue;
                const end = buf.indexOf(0, dllNameOff);
                const dll = buf.toString("latin1", dllNameOff, Math.min(end === -1 ? dllNameOff + 256 : end, buf.length));
                const thunkRva = oft !== 0 ? oft : ft;
                const thunkOff = rvaToOffset(thunkRva, sections);
                const functions = [];
                if (thunkOff !== null) {
                    const step = magic === 0x20b ? 8 : 4;
                    for (let t = 0; t < 4096; t++) {
                        const entryOff = thunkOff + t * step;
                        if (entryOff + step > buf.length)
                            break;
                        let fnRva = 0;
                        let isOrdinal = false;
                        if (step === 8) {
                            const val = u64(buf, entryOff);
                            if (val === 0n)
                                break;
                            isOrdinal = (val & 0x8000000000000000n) !== 0n;
                            if (!isOrdinal)
                                fnRva = Number(val & 0x7fffffffn);
                        }
                        else {
                            const val = u32(buf, entryOff);
                            if (val === 0)
                                break;
                            isOrdinal = (val & 0x80000000) !== 0;
                            if (!isOrdinal)
                                fnRva = val & 0x7fffffff;
                        }
                        if (isOrdinal) {
                            functions.push("ordinal");
                            continue;
                        }
                        const fnOff = rvaToOffset(fnRva, sections);
                        if (fnOff === null || fnOff + 2 >= buf.length)
                            continue;
                        const nameEnd = buf.indexOf(0, fnOff + 2);
                        const fn = buf.toString("latin1", fnOff + 2, Math.min(nameEnd === -1 ? fnOff + 258 : nameEnd, buf.length));
                        if (fn)
                            functions.push(fn);
                    }
                }
                imports.push({ dll, functions });
            }
        }
    }
    return { isPe: true, arch, imageBase, entryPoint, subsystem, sections, imports, exportNames, notes };
}
export async function analyzeFile(filePath, opts = {}) {
    const abs = path.resolve(filePath);
    const exists = fs.existsSync(abs);
    if (!exists) {
        return {
            path: abs, exists: false, size: 0, sha256: "", md5: "", hashScope: "none", bytesHashed: 0, bytesScanned: 0,
            kind: "unknown", isPe: false,
            sections: [], imports: [], importedDlls: [], exportNames: [], stringsSample: [],
            suspiciousStrings: [], licenseStrings: [], entropyOverall: 0, notes: ["Arquivo nao encontrado"]
        };
    }
    const stat = fs.statSync(abs);
    const maxScan = Math.max(1024 * 1024, opts.maxScanBytes ?? DEFAULT_MAX_SCAN);
    const maxStrings = Math.max(500, opts.maxStrings ?? 6000);
    // Hash full file by stream (never lies about hash scope).
    let sha256 = "";
    let md5 = "";
    let bytesHashed = 0;
    try {
        const h = await hashFileFull(abs);
        sha256 = h.sha256;
        md5 = h.md5;
        bytesHashed = h.bytes;
    }
    catch (e) {
        // fallback: no hash
    }
    // Read limited buffer for static scan (perf-safe).
    const fd = fs.openSync(abs, "r");
    try {
        const readSize = Math.min(stat.size, maxScan);
        const buf = Buffer.alloc(readSize);
        fs.readSync(fd, buf, 0, readSize, 0);
        const kind = detectKind(buf, abs);
        const allStrings = [...readAsciiStrings(buf, 4, maxStrings), ...readUtf16LeStrings(buf, 4, Math.floor(maxStrings / 2))];
        const uniqStrings = Array.from(new Set(allStrings)).slice(0, maxStrings);
        const lower = uniqStrings.map((s) => s.toLowerCase());
        const suspiciousStrings = uniqStrings.filter((s) => SUSPICIOUS_API.has(s)).slice(0, 200);
        const licenseStrings = uniqStrings.filter((s, i) => {
            const l = lower[i];
            return LICENSE_HINTS.some((h) => l.includes(h));
        }).slice(0, 300);
        const notes = [];
        if (stat.size > maxScan)
            notes.push(`Scan parcial: ${readSize}/${stat.size} bytes (limite ${maxScan} para nao travar o PC). Hash foi calculado no arquivo inteiro.`);
        if (!sha256)
            notes.push("Hash SHA256/MD5 indisponivel (falha ao ler arquivo para hash).");
        const base = {
            path: abs,
            exists: true,
            size: stat.size,
            sha256,
            md5,
            hashScope: sha256 ? "full-file" : "none",
            bytesHashed,
            bytesScanned: readSize,
            kind,
            isPe: kind === "pe",
            sections: [],
            imports: [],
            importedDlls: [],
            exportNames: [],
            stringsSample: uniqStrings.slice(0, 200),
            suspiciousStrings,
            licenseStrings,
            entropyOverall: entropy(buf),
            notes
        };
        if (kind === "pe") {
            const pe = parsePe(buf, abs);
            base.isPe = true;
            base.arch = pe.arch;
            base.subsystem = pe.subsystem;
            base.entryPoint = pe.entryPoint;
            base.imageBase = pe.imageBase;
            base.sections = pe.sections || [];
            base.imports = pe.imports || [];
            base.importedDlls = (pe.imports || []).map((i) => i.dll);
            base.exportNames = pe.exportNames || [];
            base.notes.push(...(pe.notes || []));
        }
        return base;
    }
    finally {
        fs.closeSync(fd);
    }
}
//# sourceMappingURL=pe.js.map