/** Tailwind config for the GCT role dashboards (admin / teacher / student). */
module.exports = {
  content: ["./admin-dashboard.html", "./teacher-dashboard.html", "./student-dashboard.html", "./js/*dashboard*.js"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#0F3D63", 700: "#0b2f4d", 500: "#1B6CA8" },   // Blueprint blue
        tevta: { DEFAULT: "#1E7B4D", 50: "#E6F3EC" },                    // TEVTA green
        steel: "#4A5A68",
        tint: "#EAF2F8",
        page: "#F3F7FA",
        line: "#E1E8EF",
        ink: "#14232F",
        muted: "#6B7C8A",
        amber: { DEFAULT: "#B7791F", 50: "#FDF3DC" },
        danger: { DEFAULT: "#B3261E", 50: "#FCE9E7" },
        accent: "var(--accent)", // set per role on <body data-role="…">
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', "-apple-system", '"Segoe UI"', "sans-serif"],
        body: ["Inter", "-apple-system", '"Segoe UI"', "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,61,99,.06), 0 4px 14px rgba(15,61,99,.06)",
      },
    },
  },
  plugins: [],
};
