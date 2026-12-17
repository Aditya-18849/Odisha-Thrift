import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Odisha Thrift",
    short_name: "Odisha Thrift",
    description: "Streetwear & thrift in Balasore. Spin every look in 3D and order on WhatsApp.",
    start_url: "/",
    display: "standalone",
    background_color: "#f1e9da",
    theme_color: "#f1e9da",
    icons: [{ src: "/ig/logo.jpg", sizes: "150x150", type: "image/jpeg" }],
  };
}
