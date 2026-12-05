// Deploy: supabase functions deploy test-api --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Content-Type": "application/json" };
const reply = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: CORS });
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ error: "Metodë e palejuar" }, 405);
  let b: any; try { b = await req.json(); } catch { return reply({ error: "Kërkesë e pavlefshme" }, 400); }
  const first = String(b.first ?? "").trim().slice(0, 60), last = String(b.last ?? "").trim().slice(0, 60);
  const code = String(b.code ?? "").trim().toUpperCase().slice(0, 40);
  if (!first || !last || !code) return reply({ error: "Plotëso emrin, mbiemrin dhe kodin." }, 400);

  const { data: g } = await db.from("groups").select("id,title,test_id,show_result,active").eq("code_hash", await sha(code)).maybeSingle();
  if (!g || !g.active) return reply({ error: "Kod i pavlefshëm ose test i mbyllur." }, 403);
  const { data: t } = await db.from("tests").select("title,duration_min,points_per_item,exercises").eq("id", g.test_id).single();
  const skey = norm(first) + "|" + norm(last);
  const { data: prev } = await db.from("submissions").select("id,allow_resubmit").eq("group_id", g.id).eq("student_key", skey).maybeSingle();
  if (prev && !prev.allow_resubmit) return reply({ error: "Ky test është dorëzuar tashmë. Kontakto mësuesin nëse të duhet ridorëzim." }, 409);

  if (b.action === "open")
    return reply({ group: g.title, title: t!.title, duration: t!.duration_min, exercises: t!.exercises });

  if (b.action === "submit") {
    const { data: k } = await db.from("answer_keys").select("key").eq("test_id", g.test_id).single();
    const per = t!.points_per_item, ans = (b.answers && typeof b.answers === "object") ? b.answers : {};
    const detail: any[] = []; let points = 0, max = 0;
    for (const ex of t!.exercises as any[]) for (const it of ex.items) {
      const a = Number.isInteger(ans[it.id]) ? ans[it.id] : null, right = k!.key[it.id], ok = a === right;
      max += per; if (ok) points += per;
      detail.push({ id: it.id, q: (ex.kind === "cloze" ? "Boshllëku " : "") + it.prompt, given: a === null ? "—" : it.options[a] ?? "—", correct: it.options[right], pts: ok ? per : 0, max: per });
    }
    const row = { group_id: g.id, first_name: first, last_name: last, student_key: skey, answers: ans, detail, points, max_points: max, allow_resubmit: false, submitted_at: new Date().toISOString() };
    const { data: s, error } = prev ? await db.from("submissions").update(row).eq("id", prev.id).select("id").single() : await db.from("submissions").insert(row).select("id").single();
    if (error) return reply({ error: error.code === "23505" ? "Ky test është dorëzuar tashmë." : "Ruajtja dështoi. Provo përsëri." }, error.code === "23505" ? 409 : 500);
    if (!g.show_result) return reply({ done: true, hidden: true });
    const { data: r } = await db.from("results").select("points,max_points,pct,grade").eq("id", s!.id).single();
    return reply({ done: true, ...r });
  }
  return reply({ error: "Veprim i panjohur" }, 400);
});
