"use server";

import { redirect } from "next/navigation";

import { signUpHref } from "@/lib/access";
import { decodeMatchAnswers, encodeMatchAnswers } from "@/lib/country-match-answers";
import { saveMoveProfile } from "@/lib/supabase/move-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Saves a guest's quiz answers to the move profile. A POST server action
 * (Next checks the request's origin), never a side effect of opening a
 * link: a crafted /match link must not overwrite someone's saved answers.
 */
export async function saveMatchAnswers(formData: FormData) {
  const encoded = String(formData.get("a") ?? "");
  const answers = decodeMatchAnswers(encoded);
  if (!answers) redirect("/match");
  const back = `/match?a=${encodeMatchAnswers(answers)}`;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(signUpHref(`${back}&save=1`));

  let saved = true;
  try {
    await saveMoveProfile(supabase, user.id, answers);
  } catch {
    saved = false;
  }
  redirect(saved ? "/account/match" : `${back}&save=1&error=save`);
}
