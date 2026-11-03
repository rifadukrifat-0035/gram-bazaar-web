"use client";
export function Timeline({ history }: any) {
  return (
    <ol className="timeline">
      {history.map((h: any, i: number) => (
        <li key={i}>
          <b>{h.status}</b>
          <small>
            {new Date(h.at).toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}
          </small>
        </li>
      ))}
    </ol>
  );
}
