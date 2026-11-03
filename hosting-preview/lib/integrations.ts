/** Provider boundaries are deliberately disabled until a real merchant contract is verified. */
export interface CourierBooking {
  orderId: string;
  recipient: { name: string; phone: string; address: string };
  weightGrams: number;
  codPoisha: number;
  idempotencyKey: string;
}
export interface CourierAdapter {
  book(input: CourierBooking): Promise<{ reference: string; status: string }>;
  track(reference: string): Promise<{ status: string }>;
}
export interface NotificationAdapter {
  send(input: {
    event: string;
    locale: "bn" | "en";
    recipient: string;
    message: string;
    idempotencyKey: string;
  }): Promise<{ providerId: string; confirmed: boolean }>;
}
export interface PaymentAdapter {
  createIntent(input: {
    orderId: string;
    amountPoisha: number;
    idempotencyKey: string;
  }): Promise<{ redirectUrl: string; providerId: string }>;
}
export const unavailableCourier: CourierAdapter = {
  async book() {
    throw new Error(
      "Courier automation is not configured. Use manual booking.",
    );
  },
  async track() {
    throw new Error("Courier tracking provider is not configured.");
  },
};
export const unavailableNotifications: NotificationAdapter = {
  async send() {
    throw new Error(
      "No notification provider is configured; nothing was sent.",
    );
  },
};
export const unavailablePayments: PaymentAdapter = {
  async createIntent() {
    throw new Error("Online payments are disabled. COD is available.");
  },
};
export const notificationTemplates = {
  bn: {
    created: "আপনার অর্ডার গ্রহণ করা হয়েছে।",
    shipped: "আপনার অর্ডার পাঠানো হয়েছে।",
  },
  en: {
    created: "Your order has been received.",
    shipped: "Your order has been dispatched.",
  },
};
