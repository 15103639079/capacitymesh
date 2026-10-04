// CapacityMesh API client — 游戏大厅作为纯客户端接入 ACU 清算网络。
// 硬约束：零改动 CapacityMesh 源码，只调用它已上线的 HTTP 接口。
//
// 接口清单（全部来自 docs/API-CONTRACT.md + server/app.py 路由表）：
//   POST /api/auth/register|login|logout  →  cm_session cookie 会话
//   GET  /api/auth/me                     →  当前用户（含 public_uid，转账目标）
//   GET  /api/ledger                      →  ACU 余额 = 游戏积分
//   POST /api/transfers                   →  ACU 划转（带 tx_hash 哈希链凭证）
//   GET  /api/transfers/chain             →  结算历史与链校验

export interface AcuUser {
  id: string;
  uid: string;          // public_uid —— 转账 recipient 用它
  email: string;
  phone: string;
  role: string;
  display_name: string;
  avatar_color: string;
  avatar_data: string;
}

export interface AcuTransfer {
  id: string;
  amount: number;
  memo: string;
  sender: { id: string; uid: string; email: string };
  recipient: { id: string; uid: string; email: string; phone: string };
  sender_balance: number;
  recipient_balance: number;
  previous_hash: string;
  tx_hash: string;
  created_at: number;
  network: string;
}

export interface AcuLedgerEntry {
  id: string;
  amount: number;
  kind: string;
  created_at: number;
  [k: string]: unknown;
}

export class AcuError extends Error {
  code: string;
  status: number;
  retryable: boolean;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AcuError";
    this.status = status;
    this.code = code;
    // 余额不足 / 未登录是可预期业务错误，不算网络故障
    this.retryable = code === "INTERNAL_ERROR" || status >= 500;
  }
}

// 游戏大厅生产环境挂在 CapacityMesh 的同源 /game/ 下。
// API 始终使用当前 origin，才能复用 Path=/ 的 cm_session，避免产生第二套登录边界。
const DEFAULT_BASE = typeof window === "undefined" ? "" : window.location.origin;

export function getBaseUrl(): string {
  return DEFAULT_BASE;
}

interface CallOpts {
  method?: "GET" | "POST";
  body?: unknown;
  /** 写操作幂等键；转账用它防止重复扣款 */
  idempotencyKey?: string;
}

async function call<T>(path: string, opts: CallOpts = {}): Promise<T> {
  const { method = "GET", body, idempotencyKey } = opts;
  let res: Response;
  try {
    res = await fetch(getBaseUrl() + path, {
      method,
      // 会话 cookie（cm_session）必须随请求携带
      credentials: "include",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AcuError(0, "NETWORK_ERROR", "无法连接 CapacityMesh 网络");
  }

  let payload: unknown = {};
  try {
    payload = await res.json();
  } catch {
    /* 非 JSON 响应体 */
  }

  if (!res.ok) {
    const err = (payload as { error?: { code?: string; message?: string } })?.error;
    throw new AcuError(res.status, err?.code || "HTTP_" + res.status, err?.message || "请求失败");
  }
  return payload as T;
}

/* ────────────────────────── 身份与会话 ────────────────────────── */

export function register(email: string, password: string, displayName?: string) {
  return call<{ user: AcuUser }>("/api/auth/register", {
    method: "POST",
    body: { email, password, display_name: displayName || email.split("@")[0] },
  });
}

export function login(email: string, password: string) {
  return call<{ user: AcuUser }>("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function logout() {
  return call<{ ok?: boolean }>("/api/auth/logout", { method: "POST" });
}

export function me() {
  return call<{ user: AcuUser }>("/api/auth/me");
}

/* ────────────────────────── ACU 余额与账本 ────────────────────────── */

export interface AcuLedger {
  balance?: number | { confirmed?: number; available?: number };
  entries?: AcuLedgerEntry[];
  [k: string]: unknown;
}

export function ledger() {
  return call<AcuLedger>("/api/ledger");
}

/** 把 /api/ledger 的多种可能返回形状归一成「可用余额」整数 */
export function availableBalance(payload: AcuLedger): number {
  const b = payload.balance;
  if (typeof b === "number") return Math.trunc(b);
  if (b && typeof b === "object") {
    const avail = b.available ?? b.confirmed;
    if (typeof avail === "number") return Math.trunc(avail);
  }
  if (typeof payload.available === "number") return Math.trunc(payload.available);
  if (typeof payload.confirmed === "number") return Math.trunc(payload.confirmed);
  return 0;
}

/* ────────────────────────── ACU 划转 / 结算 ────────────────────────── */

export interface TransferParams {
  /** 收款方公开标识：public_uid / 手机号 / 邮箱 */
  recipient: string;
  /** 整数 ACU，1 ~ 1_000_000_000 */
  amount: number;
  /** 备注，≤200 字。游戏结算写明来源，如 "poker hand #42 win" */
  memo?: string;
  /** 幂等键，防重复扣款。同 key 重复调用返回同一结果 */
  idempotencyKey?: string;
}

export function transfer(p: TransferParams) {
  return call<AcuTransfer>("/api/transfers", {
    method: "POST",
    body: { recipient: p.recipient, amount: Math.trunc(p.amount), memo: p.memo || "" },
    idempotencyKey: p.idempotencyKey,
  });
}

export function transferChain() {
  return call<{ entries?: unknown[]; transfers?: unknown[]; [k: string]: unknown }>(
    "/api/transfers/chain"
  );
}

/* ────────────────────────── 公开信息 ────────────────────────── */

export function rates() {
  return call<Record<string, unknown>>("/api/rates");
}
