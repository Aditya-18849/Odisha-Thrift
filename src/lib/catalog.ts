// Shared, server-safe catalogue data. Everything a crawler should read lives here
// and is rendered as HTML; the 3D canvas only mirrors it.

export const BRAND = {
  name: "Odisha Thrift",
  handle: "@odisha_thrift",
  instagram: "https://www.instagram.com/odisha_thrift/",
  // Number shown on the brand's recent reels. TODO: owner to confirm.
  phoneDisplay: "81178 21815",
  phone: "+918117821815",
  whatsapp: "https://wa.me/918117821815?text=Hi%20Odisha%20Thrift%2C%20I%20saw%20your%20website%20and%20want%20to%20order",
  whatsappGroup: "https://chat.whatsapp.com/HHu2YCaWHk3DPSyICczad5",
  address: "Hemkapada Chhak, near HDFC Bank, Sunhat, Balasore, Odisha 756002",
  maps: "https://www.google.com/maps/search/?api=1&query=Odisha+Thrift+Hemkapada+Chhak+Balasore",
};

export type Drop = { img: string; reel: string; title: string; caption: string; date: string };

export const DROPS: Drop[] = [
  { img: "/ig/r03.jpg", reel: "Dg2YQIdIrw6", title: "Bandit Varsity", caption: "Jeans / jackets / hoodie / tee · ₹349", date: "12 Dec" },
  { img: "/ig/r02.jpg", reel: "Dg5EZJIIW3F", title: "Combo Offer", caption: "2 for ₹500 + free track pants", date: "13 Dec" },
  { img: "/ig/r04.jpg", reel: "DgsEWZySAaw", title: "Hoodie Rack", caption: "Jeans / jackets / hoodie / tee · ₹350", date: "8 Dec" },
  { img: "/ig/r11.jpg", reel: "Df95ajexmCs", title: "Full Price List", caption: "Jackets, hoodies, boxy tees ₹349 · sweats ₹249", date: "20 Nov" },
  { img: "/ig/r12.jpg", reel: "Df7RG2AtaCj", title: "Track Tops", caption: "Sweatshirts ₹249 · jeans ₹349", date: "19 Nov" },
  { img: "/ig/r05.jpg", reel: "Dghjn6TyFL8", title: "Baggy Denim", caption: "Baggy ₹350 · leather jackets ₹499", date: "4 Dec" },
  { img: "/ig/r08.jpg", reel: "DgPrR8JhP6I", title: "Web Zip Hoodie", caption: "Jeans / jackets / sweaters · ₹349", date: "27 Nov" },
  { img: "/ig/r10.jpg", reel: "DgASarnR-eB", title: "Spider Hoodie", caption: "Jackets / jeans / waffle · ₹349", date: "21 Nov" },
  { img: "/ig/r01.jpg", reel: "DhA6aY8h7LW", title: "Followers Only", caption: "Jackets 100 · hoodies 50", date: "16 Dec" },
  { img: "/ig/r06.jpg", reel: "DgSuBXkhjMo", title: "10K Night Sale", caption: "Jeans ₹249 · hoodies ₹199", date: "28 Nov" },
];
