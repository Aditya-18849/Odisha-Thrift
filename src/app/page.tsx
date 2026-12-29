import Image from "next/image";
import ShopApp from "@/components/shop/ShopApp";
import PiecesGrid from "@/components/shop/PiecesGrid";
import TiltCard from "@/components/TiltCard";
import { BRAND, DROPS } from "@/lib/catalog";
import { ALL_PIECES, PHOTO_CREDIT, SCAN_CREDIT, formatPrice } from "@/lib/looks";
import { SITE_URL } from "@/lib/site";

const STORE_LD = {
  "@context": "https://schema.org",
  "@type": "ClothingStore",
  name: BRAND.name,
  url: SITE_URL,
  image: `${SITE_URL}/ig/r07.jpg`,
  logo: `${SITE_URL}/ig/logo.jpg`,
  telephone: BRAND.phone,
  priceRange: "₹99 - ₹499",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Hemkapada Chhak, near HDFC Bank, Sunhat",
    addressLocality: "Balasore",
    addressRegion: "Odisha",
    postalCode: "756002",
    addressCountry: "IN",
  },
  hasMap: BRAND.maps,
  sameAs: [BRAND.instagram],
};

const TICKER = ["Baggy", "Bootcut", "Surplus", "Thrifted", "Retail", "Wholesale", "Online delivery", "Balasore"];

export default function Home() {
  return (
    <>
      <a className="ot-skip" href="#main">Skip to content</a>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STORE_LD).replace(/</g, "\\u003c") }} />
      <ShopApp />

      <main id="main">
        <section className="ot3-intro" aria-labelledby="hero-title">
          <div>
            <p className="ot-eyebrow">
              <span className="ot-pin" aria-hidden>●</span> Hemkapada Chhak · Balasore, Odisha
            </p>
            <h1 id="hero-title">
              Building Odisha&rsquo;s <em>biggest</em> streetwear community
            </h1>
          </div>
          <div>
            <p className="ot-lede">
              Baggy fits, bootcut denim, surplus jackets and thrifted hoodies. Spin every look in 3D, tap a piece into
              your bag, and send the order to us on WhatsApp.
            </p>
            <ul className="ot-stats">
              <li><strong>10.9K</strong><span>on Instagram</span></li>
              <li><strong>Retail</strong><span>+ wholesale</span></li>
              <li><strong>Online</strong><span>delivery</span></li>
            </ul>
          </div>
        </section>

        <div className="ot-ticker" aria-hidden>
          <div className="ot-ticker-track">
            {[...TICKER, ...TICKER, ...TICKER].map((t, i) => (
              <span key={i}>{t}<b>✦</b></span>
            ))}
          </div>
        </div>

        {/* -------------------------------------------------------------- PIECES */}
        <section id="pieces" className="ot-section" aria-labelledby="pieces-title">
          <div className="ot-section-head">
            <p className="ot-eyebrow">Every piece in 3D</p>
            <h2 id="pieces-title">Pieces</h2>
            <p className="ot-section-note">Tap any piece to see it up close on the model. Photos are demos for now.</p>
          </div>
          <PiecesGrid />
        </section>

        {/* --------------------------------------------------------------- DROPS */}
        <section id="drops" className="ot-section" aria-labelledby="drops-title">
          <div className="ot-section-head">
            <p className="ot-eyebrow">Fresh off the reels</p>
            <h2 id="drops-title">Recent drops</h2>
            <p className="ot-section-note">
              Stock moves fast and every piece is one of a kind. Prices are from our reels and change with each drop,
              so check on WhatsApp before you pay.
            </p>
          </div>
          <div className="ot-drops">
            {DROPS.map((d) => (
              <TiltCard key={d.reel} href={`https://www.instagram.com/odisha_thrift/reel/${d.reel}/`} label={`${d.title} — watch the reel on Instagram`}>
                <Image src={d.img} alt={`${d.title}: ${d.caption}`} width={361} height={640} sizes="(max-width: 700px) 50vw, 25vw" />
                <span className="ot-drop-glare" />
                <span className="ot-drop-meta">
                  <span className="ot-drop-date">{d.date}</span>
                  <strong>{d.title}</strong>
                  <span>{d.caption}</span>
                </span>
              </TiltCard>
            ))}
          </div>
        </section>

        {/* ---------------------------------------------------------- CATEGORIES */}
        <section className="ot-section ot-cats" aria-labelledby="cats-title">
          <div className="ot-section-head">
            <p className="ot-eyebrow">What&rsquo;s on the racks</p>
            <h2 id="cats-title">Shop by fit</h2>
          </div>
          <ul className="ot-cat-list">
            {[
              ["Baggy", "Relaxed, oversized streetwear cuts"],
              ["Bootcut", "Denim that opens over your sneakers"],
              ["Jackets", "Varsity, leather, puffer and track tops"],
              ["Hoodies", "Fleece, zip-ups and graphic pullovers"],
              ["Jeans", "Light, mid and washed-black denim"],
              ["Tees & jerseys", "Boxy tees and sports jerseys"],
              ["Track pants", "Often free with combo offers"],
              ["Sweatshirts", "Crewnecks and waffle knits"],
            ].map(([n, d], i) => (
              <li key={n}>
                <span className="ot-cat-num">{String(i + 1).padStart(2, "0")}</span>
                <strong>{n}</strong>
                <span>{d}</span>
              </li>
            ))}
          </ul>
          <p className="ot-sr-catalog">
            In 3D now: {ALL_PIECES.map((p) => `${p.name} (${formatPrice(p.price)})`).join("; ")}.
          </p>
        </section>

        {/* ------------------------------------------------------- RETAIL / WHOLESALE */}
        <section id="wholesale" className="ot-section ot-split" aria-labelledby="split-title">
          <h2 id="split-title" className="ot-visually-hidden">Retail and wholesale</h2>
          <article className="ot-split-card">
            <p className="ot-eyebrow">For you</p>
            <h3>Retail</h3>
            <p>Walk into the store in Balasore or order online. Single pieces, combo offers and follower-only deals.</p>
            <a className="ot-btn" href={BRAND.whatsapp} target="_blank" rel="noopener">Ask about a piece</a>
          </article>
          <article className="ot-split-card is-alt">
            <p className="ot-eyebrow">For resellers &amp; stores</p>
            <h3>Wholesale</h3>
            <p>Buying surplus and thrifted stock in bulk? Message us for bundles, current lots and bulk pricing.</p>
            <a
              className="ot-btn ot-btn-dark"
              href={`https://wa.me/${BRAND.phone.replace("+", "")}?text=${encodeURIComponent("Hi Odisha Thrift, I'm interested in wholesale / bulk orders.")}`}
              target="_blank"
              rel="noopener"
            >
              Wholesale enquiry
            </a>
          </article>
        </section>

        {/* ---------------------------------------------------------- HOW TO ORDER */}
        <section className="ot-section" aria-labelledby="order-title">
          <div className="ot-section-head">
            <p className="ot-eyebrow">Online delivery available</p>
            <h2 id="order-title">How to order</h2>
          </div>
          <ol className="ot-steps">
            <li><strong>Spot it</strong><span>Find a piece in the showroom above or on our Instagram reels.</span></li>
            <li><strong>Message us</strong><span>Send a screenshot on WhatsApp or Instagram DM with your size.</span></li>
            <li><strong>Confirm</strong><span>We check stock and confirm the price and delivery details with you.</span></li>
            <li><strong>Unbox</strong><span>Your parcel ships to your door. Tag us in your fit check.</span></li>
          </ol>
        </section>

        {/* ------------------------------------------------------------ HIGHLIGHTS */}
        <section className="ot-section ot-community" aria-labelledby="community-title">
          <div className="ot-section-head">
            <p className="ot-eyebrow">The community</p>
            <h2 id="community-title">Reviews, parcels &amp; fit checks</h2>
          </div>
          <div className="ot-highlights">
            {[
              ["REVIEWS", "/ig/hl-reviews.jpg", "17979295388913160"],
              ["PARCEL", "/ig/hl-parcel.jpg", "18151521901530034"],
              ["FIT CHECK", "/ig/hl-fitcheck.jpg", "18043560740810543"],
            ].map(([t, img, id]) => (
              <a key={t} href={`https://www.instagram.com/stories/highlights/${id}/`} target="_blank" rel="noopener" className="ot-hl">
                <Image src={img} alt="" width={150} height={150} />
                <span>{t}</span>
              </a>
            ))}
          </div>
          <div className="ot-community-cta">
            <a className="ot-btn" href={BRAND.instagram} target="_blank" rel="noopener">Follow {BRAND.handle}</a>
            <a className="ot-btn ot-btn-ghost" href={BRAND.whatsappGroup} target="_blank" rel="noopener">Join the WhatsApp group</a>
          </div>
        </section>

        {/* ----------------------------------------------------------------- VISIT */}
        <section id="visit" className="ot-section ot-visit" aria-labelledby="visit-title">
          <div className="ot-visit-img">
            <Image src="/ig/r07.jpg" alt="The Odisha Thrift storefront sign in Balasore" width={361} height={640} sizes="(max-width: 800px) 100vw, 40vw" />
          </div>
          <div className="ot-visit-copy">
            <p className="ot-eyebrow">Visit the store</p>
            <h2 id="visit-title">Hemkapada Chhak, near HDFC Bank</h2>
            <address>
              Odisha Thrift<br />
              Hemkapada Chhak, near HDFC Bank<br />
              Sunhat, Balasore, Odisha 756002
            </address>
            <dl className="ot-facts">
              <div><dt>Call / WhatsApp</dt><dd><a href={`tel:${BRAND.phone}`}>{BRAND.phoneDisplay}</a></dd></div>
              <div><dt>Instagram</dt><dd><a href={BRAND.instagram} target="_blank" rel="noopener">{BRAND.handle}</a></dd></div>
              <div><dt>Delivery</dt><dd>Online delivery available</dd></div>
            </dl>
            <div className="ot-community-cta">
              <a className="ot-btn" href={BRAND.maps} target="_blank" rel="noopener">Get directions</a>
              <a className="ot-btn ot-btn-ghost" href={`tel:${BRAND.phone}`}>Call the store</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="ot-footer">
        <p className="ot-footer-big" aria-hidden>Odisha Thrift</p>
        <div className="ot-footer-row">
          <span>Unisex streetwear · Thrifted &amp; surplus · Balasore, Odisha</span>
          <span>Life isn&rsquo;t perfect but your outfit can be.</span>
          <a href={SCAN_CREDIT.href} target="_blank" rel="noopener">{SCAN_CREDIT.text}</a>
          <a href={PHOTO_CREDIT.href} target="_blank" rel="noopener">{PHOTO_CREDIT.text}</a>
        </div>
      </footer>
    </>
  );
}
