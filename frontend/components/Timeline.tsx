"use client";
import {stateLabel} from "@/lib/locale";
export function Timeline({ history,lang="en" }: any) {
  return (
    <ol className="timeline">
      {history.map((h: any, i: number) => (
        <li key={i}>
          <b>{stateLabel(h.status,lang)}</b>
          <small>
            {new Date(h.at).toLocaleString(lang==="bn"?"bn-BD":"en-BD", { timeZone: "Asia/Dhaka" })}
          </small>
        </li>
      ))}
    </ol>
  );
}
