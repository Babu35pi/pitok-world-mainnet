"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { postJson } from "../lib/videos-client";
import type { PiSession } from "../lib/pi-client";

type Summary = { gross_earned: number; platform_fees: number; reserved_amount: number; available_balance: number };
type RequestRow = { id: string; amount: number; status: string; requested_at: string; txid: string | null };
type AccountResponse = { summary: Summary; requests: RequestRow[] };

type Props = { accessToken: string | null; onRequireAuth: () => Promise<PiSession | null>; onMessage: (message: string) => void };

export function CreatorPanel({ accessToken, onRequireAuth, onMessage }: Props) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const key = accessToken ? ["creator-account", accessToken] as const : null;
  const { data, error, mutate } = useSWR(key, ([, token]) => postJson<AccountResponse>("/api/creator/payouts", { accessToken: token, action: "summary" }));

  const requestPayout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    setBusy(true);
    try {
      await postJson<AccountResponse>("/api/creator/payouts", { accessToken: session.accessToken, action: "request", amount });
      setAmount("");
      await mutate();
      onMessage("Payout request submitted. A manual review is required before Pi is sent.");
    } catch (requestError) {
      onMessage(requestError instanceof Error ? requestError.message : "Could not submit payout request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel creator-panel" aria-labelledby="creator-panel-heading">
      <p className="eyebrow">CREATOR ECONOMY</p>
      <h2 id="creator-panel-heading">Your earnings</h2>
      {!accessToken ? <>
        <p className="balance-caption">Connect Pi to see your balance and request a payout.</p>
        <p className="balance-value">— Pi</p>
      </> : error ? <p className="payout-status" role="alert">Could not load your creator account.</p> : <>
        <p className="balance-value">{Number(data?.summary.available_balance ?? 0).toFixed(2)} <span>Pi</span></p>
        <p className="balance-caption">Available · minimum payout 1 Pi</p>
        <div className="earnings-row"><span>Earned after fees</span><strong>{Number(data?.summary.gross_earned ?? 0).toFixed(2)} Pi</strong></div>
        <div className="earnings-row"><span>Pending / paid out</span><strong>{Number(data?.summary.reserved_amount ?? 0).toFixed(2)} Pi</strong></div>
        <form className="payout-form" onSubmit={(event) => void requestPayout(event)}>
          <label className="sr-only" htmlFor="payout-amount">Payout amount in Pi</label>
          <input id="payout-amount" className="text-field" type="number" min="1" step="0.00000001" max={data?.summary.available_balance ?? undefined} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Amount in Pi" />
          <button className="button button-small" type="submit" disabled={busy || !amount}>{busy ? "Sending…" : "Request"}</button>
        </form>
        <p className="creator-explainer">Tips pay creators 90% after a 10% platform fee. Payouts are reviewed and sent manually.</p>
        {data?.requests?.length ? <ul className="payout-history" aria-label="Recent payout requests">{data.requests.slice(0, 3).map((item) => <li key={item.id}><span>{new Date(item.requested_at).toLocaleDateString()}</span><span>{Number(item.amount).toFixed(2)} Pi · {item.status}</span></li>)}</ul> : null}
      </>}
    </section>
  );
}
