"use client";

/**
 * Donation block - port of boc_helper.py donate().
 *
 * The original renders a PayPal payment QR (left, right-aligned inside the
 * 40% column) + "click to donate" text + a PayPal donate button image inside
 * a link to the hosted button (right). The two image files (donation_paypal.png,
 * donation.png) were never committed upstream - they only existed in the old
 * server's streamlit/assets directory - so they were reconstructed into
 * /public/assets: the QR encodes the same PayPal hosted-button URL, and the
 * button is PayPal's official btn_donateCC_LG graphic converted to PNG.
 * The styled-button fallback below still applies if an image is missing.
 */

import { useBoc } from "@/lib/boc-context";
import { Markdown } from "./markdown";

const PAYPAL_DONATE_URL =
  "https://www.paypal.com/donate/?hosted_button_id=UUX9RDF6KEW3J";

export function Donate() {
  const { intMsgs } = useBoc();

  return (
    <div className="mt-6">
      <Markdown children={intMsgs["page_donate_part_1"] ?? ""} />
      <div className="grid grid-cols-[2fr_1fr_2fr] items-center gap-4 mt-4">
        <div className="flex justify-end pr-2">
          {/* donation_paypal.png: QR for the same hosted button (reconstructed) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/donation_paypal.png"
            alt="PayPal QR"
            width={120}
            className="border border-black/10 rounded"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        </div>
        <div className="text-center text-sm text-black/70 whitespace-pre-line">
          {intMsgs["tit_donation_click"] ?? ""}
        </div>
        <div className="flex justify-center">
          <a href={PAYPAL_DONATE_URL} target="_blank" rel="noreferrer">
            {/* donation.png: official PayPal button graphic (reconstructed) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/donation.png"
              alt="Donate with PayPal"
              width={100}
              onError={(e) => {
                // Fallback to a styled button when the logo is missing.
                const img = e.currentTarget as HTMLImageElement;
                img.style.display = "none";
                const btn = document.getElementById("paypal-donate-btn");
                if (btn) btn.style.display = "inline-block";
              }}
            />
            <button
              id="paypal-donate-btn"
              type="button"
              className="boc-button"
              style={{ display: "none" }}
            >
              Donate via PayPal
            </button>
          </a>
        </div>
      </div>
    </div>
  );
}
