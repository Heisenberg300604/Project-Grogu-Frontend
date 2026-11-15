/**
 * Reward-pool payments with Razorpay.
 *
 * 1. `createOrder` asks the API for a Razorpay order (the key secret stays on
 *    the server; the amount is recorded there).
 * 2. `openCheckout` loads Razorpay's Checkout script and opens it.
 * 3. On success, `verifyPayment` sends Razorpay's signed result back. The API
 *    checks the signature and credits the pool the amount from step 1.
 *
 * If the browser closes between 2 and 3, Razorpay's webhook credits the pool
 * instead, so a paid order is never lost.
 */

import type {
  CheckoutOrder,
  PaymentCaptureResult,
  PaymentsConfig,
  RewardPoolView,
  User,
} from "@/lib/types";
import { useGroguStore } from "@/lib/store/grogu-store";

import { dedupe } from "./dedupe";
import { apiFetch, ServiceError } from "./http";

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function getPaymentsConfig(): Promise<PaymentsConfig> {
  return dedupe("payments:config", () =>
    apiFetch<PaymentsConfig>("/api/v1/payments/config", { auth: false }),
  );
}

export function getRewardPool(playtestId: string): Promise<RewardPoolView> {
  return apiFetch<RewardPoolView>(`/api/v1/playtests/${playtestId}/reward-pool`);
}

export function createOrder(playtestId: string, amount: number): Promise<CheckoutOrder> {
  return apiFetch<CheckoutOrder>("/api/v1/payments/orders", {
    method: "POST",
    body: { playtestId, amount },
  });
}

export async function verifyPayment(result: RazorpaySuccess): Promise<PaymentCaptureResult> {
  const capture = await apiFetch<PaymentCaptureResult>("/api/v1/payments/verify", {
    method: "POST",
    body: {
      razorpayOrderId: result.razorpay_order_id,
      razorpayPaymentId: result.razorpay_payment_id,
      razorpaySignature: result.razorpay_signature,
    },
  });
  // The playtest's pool figures and the notification come with the bootstrap.
  void useGroguStore.getState().refresh();
  return capture;
}

/* -------------------------------------------------------------------------- */
/*  Checkout                                                                   */
/* -------------------------------------------------------------------------- */

export interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadCheckoutScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new ServiceError("Checkout only runs in the browser.", "server-error"));
  }
  if (window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CHECKOUT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(
        new ServiceError(
          "Couldn't load Razorpay. Check your connection or ad blocker and try again.",
          "network",
        ),
      );
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export type CheckoutOutcome =
  | { status: "paid"; capture: PaymentCaptureResult }
  | { status: "dismissed" }
  | { status: "failed"; message: string };

/**
 * Opens Razorpay Checkout for an order and resolves when the customer pays,
 * closes the window, or the payment fails. A failed attempt can be retried in
 * the same window, so "failed" is only reported if they then close it.
 */
export async function openCheckout(order: CheckoutOrder, payer: Pick<User, "name" | "email">): Promise<CheckoutOutcome> {
  await loadCheckoutScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) {
    throw new ServiceError("Razorpay didn't load. Please try again.", "network");
  }

  return new Promise<CheckoutOutcome>((resolve, reject) => {
    let lastFailure: string | null = null;
    let settled = false;

    const instance = new Razorpay({
      key: order.keyId,
      order_id: order.razorpayOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: "Grogu",
      description: order.description,
      prefill: { name: payer.name, email: payer.email },
      notes: { playtest_id: order.playtestId },
      theme: { color: "#5b3ff0" },
      handler: (response: RazorpaySuccess) => {
        settled = true;
        verifyPayment(response).then(
          (capture) => resolve({ status: "paid", capture }),
          (error: unknown) => reject(error),
        );
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          resolve(lastFailure ? { status: "failed", message: lastFailure } : { status: "dismissed" });
        },
      },
    });

    instance.on("payment.failed", (response) => {
      lastFailure = response.error?.description ?? "The payment didn't go through.";
    });

    instance.open();
  });
}
