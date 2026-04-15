const { createClient } = require("@supabase/supabase-js");
const sb = createClient(
  "https://obrsuzbzyrdjdqqsynaz.supabase.co",
  "sb_secret_asdasd",
  {
    auth: { autoRefreshToken: false, persistSession: false },
  }
);
sb.auth.admin.listUsers({ page: 1, perPage: 100 }).then(({ data }) => {
  const testUser = data.users.find(
    (x) => x.email === "test-verify-check@example.com"
  );
  if (testUser) {
    sb.auth.admin
      .deleteUser(testUser.id)
      .then(() => console.log("Deleted test user"));
  }
  const unconfirmed = data.users.filter((x) => x.email_confirmed_at === null);
  if (unconfirmed.length) {
    console.log("Unconfirmed users:");
    unconfirmed.forEach((x) =>
      console.log(" -", x.email, "created:", x.created_at)
    );
  } else {
    console.log("All", data.users.length, "users have confirmed emails");
  }
  console.log("\nRecent registrations:");
  data.users
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5)
    .forEach((x) => {
      const conf = x.email_confirmed_at
        ? x.email_confirmed_at.substring(0, 16)
        : "NO";
      console.log(
        " -",
        x.email,
        "| created:",
        x.created_at.substring(0, 16),
        "| confirmed:",
        conf
      );
    });
});
