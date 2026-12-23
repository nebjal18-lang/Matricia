import {describe,it,expect}from"vitest";
import{paymentFormActionPolicy}from"./payment-form-policy";
const configured={PAYMENT_PROVIDER:"CMI",CMI_GATEWAY_URL:"https://testpayment.cmi.co.ma/fim/est3Dgate",CMI_GATEWAY_ALLOWED_HOSTS:"testpayment.cmi.co.ma"};
describe("payment form CSP",()=>{
 it("permits only the configured CMI origin, not paths or signed fields",()=>{expect(paymentFormActionPolicy(configured)).toBe("form-action 'self' https://testpayment.cmi.co.ma");});
 it("permits the configured CMI origin when PayPal is the default and CMI is also allowed",()=>{expect(paymentFormActionPolicy({...configured,PAYMENT_PROVIDER:"PAYPAL",PAYMENT_PROVIDER_ALLOWLIST:"PAYPAL,CMI"})).toBe("form-action 'self' https://testpayment.cmi.co.ma");});
 it("denies CMI when the server allowlist excludes it",()=>{expect(paymentFormActionPolicy({...configured,PAYMENT_PROVIDER_ALLOWLIST:"PAYPAL"})).toBe("form-action 'self'");});
 it.each([{}, {...configured,PAYMENT_PROVIDER:"PAYPAL"}, {...configured,CMI_GATEWAY_ALLOWED_HOSTS:"*"}, {...configured,CMI_GATEWAY_ALLOWED_HOSTS:"other.example"}, {...configured,CMI_GATEWAY_URL:"http://testpayment.cmi.co.ma/gateway"}, {...configured,CMI_GATEWAY_URL:"https://user:password@testpayment.cmi.co.ma/gateway"}, {...configured,CMI_GATEWAY_URL:"https://testpayment.cmi.co.ma.attacker.example/"}, {...configured,CMI_GATEWAY_URL:"invalid"}])("fails closed for unrelated or invalid configuration %#",env=>{expect(paymentFormActionPolicy(env)).toBe("form-action 'self'");});
});

describe("chaque condition de l'adresse de paiement suffit à la refuser", () => {
  const policy = (url: string) => paymentFormActionPolicy({ PAYMENT_PROVIDER: "CMI", CMI_GATEWAY_URL: url, CMI_GATEWAY_ALLOWED_HOSTS: "pay.example.invalid" });
  it.each(["http://pay.example.invalid/x", "https://user@pay.example.invalid/x", "https://:secret@pay.example.invalid/x", "https://autre.example.invalid/x"])("%s", (url) => {
    expect(policy(url)).toBe("form-action 'self'");
  });
  it("autorise l'origine HTTPS déclarée", () => { expect(policy("https://pay.example.invalid/x")).toBe("form-action 'self' https://pay.example.invalid"); });
});
