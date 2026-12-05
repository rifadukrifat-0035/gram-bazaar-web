export const money = (n: number) =>
  "৳" +
  new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(n / 100);
