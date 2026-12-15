"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorText, loadMe, post, saveToken } from "@/lib/client/api";
import { parseCode } from "@/lib/shared";
import { Icon, Spinner, btn, INPUT_CODE, FORM_ERROR } from "./ui";

/** Hai lối vào ở trang chủ: tạo phòng mới hoặc nhập mã phòng có sẵn. */
export default function LandingActions() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const create = async () => {
    setError("");
    setCreating(true);
    try {
      const res = await post<{ code: string; token: string }>("/api/rooms", loadMe());
      saveToken(res.code, res.token);
      router.push(`/r/${res.code.toLowerCase()}`);
    } catch (e) {
      setError(errorText(e));
      setCreating(false);
    }
  };

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCode(code);
    if (!parsed) { setError("Mã phòng gồm 4 ký tự sau chữ KB, ví dụ KB-7Q2M."); return; }
    setError("");
    router.push(`/r/${parsed.toLowerCase()}`);
  };

  return (
    <div className="hero-actions mt-7 max-w-[500px]">
      <button type="button" className={btn("ink", "lg")} onClick={create} disabled={creating}>
        {creating ? <Spinner /> : <Icon name="cam" />} Tạo phòng chụp
      </button>

      <form className="mt-[22px]" onSubmit={join}>
        <label htmlFor="join-code" className="mb-1.5 block text-[0.92rem] text-muted">Có mã phòng rồi?</label>
        <div className="flex gap-2">
          <input id="join-code" className={`${INPUT_CODE} min-w-0 flex-1`} placeholder="VD: KB-7Q2M" value={code} maxLength={60}
            autoComplete="off" autoCapitalize="characters" spellCheck={false}
            onChange={e => { setCode(e.target.value); setError(""); }} />
          <button type="submit" className={btn("outline")} disabled={!code.trim()}>Vào phòng</button>
        </div>
      </form>
      {error && <p className={FORM_ERROR} role="alert"><Icon name="alert" size={18} /> {error}</p>}
    </div>
  );
}
