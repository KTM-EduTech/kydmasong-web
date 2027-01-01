-- NOT YET RUN. Prepared 2026-12-17; decisions filled in 2027-01-01 (consent banner, 14-month event data).
-- Updates the live Cookie Policy and Privacy Policy for Google Analytics 4, and describes Google reCAPTCHA
-- and Resend as in use (checked on the live site and in Resend on 2027-01-01).
-- Wording and steps: docs/ga4-policy-updates.md.
--
-- Run only when Kyd has approved the wording and GA4 is about to be switched on.
-- It also stops if either policy has been edited since 2026-12-17, so newer CMS edits are never overwritten.

begin;

create function pg_temp.txt(t text) returns jsonb language sql as
$$ select jsonb_build_object('type', 'text', 'text', t) $$;
create function pg_temp.bold(t text) returns jsonb language sql as
$$ select pg_temp.txt(t) || '{"marks":[{"type":"bold"}]}' $$;
create function pg_temp.code(t text) returns jsonb language sql as
$$ select pg_temp.txt(t) || '{"marks":[{"type":"code"}]}' $$;
create function pg_temp.node(kind text, variadic kids jsonb[]) returns jsonb language sql as
$$ select jsonb_build_object('type', kind, 'content', to_jsonb(kids)) $$;
create function pg_temp.p(t text) returns jsonb language sql as
$$ select pg_temp.node('paragraph', pg_temp.txt(t)) $$;
create function pg_temp.tr(a text, b text) returns jsonb language sql as
$$ select pg_temp.node('tableRow', pg_temp.node('tableCell', pg_temp.p(a)), pg_temp.node('tableCell', pg_temp.p(b))) $$;
-- Replaces nodes first..last of the document (0-based) with new ones. last = first - 1 inserts before `first`.
create function pg_temp.splice(doc jsonb, first int, last int, variadic new jsonb[]) returns jsonb language sql as $$
  select jsonb_agg(n order by part, ord) from (
    select 1 as part, o as ord, e as n from jsonb_array_elements(doc) with ordinality x(e, o) where o <= first
    union all select 2, o, e from unnest(new) with ordinality x(e, o)
    union all select 3, o, e from jsonb_array_elements(doc) with ordinality x(e, o) where o > last + 1
  ) s $$;
create function pg_temp.add_child(doc jsonb, i int, child jsonb) returns jsonb language sql as
$$ select jsonb_set(doc, array[i::text, 'content'], (doc->i->'content') || jsonb_build_array(child)) $$;

do $do$
declare
  -- ===== DECISIONS (Kyd, 1 Jan 2027) =======================================
  v_consent   text := 'banner';      -- 'banner' or 'no-banner'
  -- From GA4 > Admin > Data retention. On 2027-01-01 it showed: event '14 months', user '14 months', reset on.
  v_event     text := '14 months';   -- '2 months' or '14 months'
  v_user      text := '14 months';   -- '2 months' or '14 months'
  v_reset     boolean := true;       -- true if "Reset on new user activity" is on, otherwise false
  -- =========================================================================
  c_cookie  constant uuid := 'ad2919ec-2e56-4479-b202-bc7705171f9a';
  c_privacy constant uuid := 'b28a7753-5bad-4888-8983-cb3d714ad9e2';
  v_today   text := to_char(now() at time zone 'Asia/Bangkok', 'FMDD FMMonth YYYY');
  v_keep    text;
  v_choice  text;
  v_basis   text;
  d jsonb;
begin
  if v_consent not in ('banner', 'no-banner') then
    raise exception 'Set v_consent to banner or no-banner first. Nothing was changed.';
  end if;
  if v_event not in ('2 months', '14 months') or v_user not in ('2 months', '14 months') or v_reset is null then
    raise exception 'Set v_event, v_user and v_reset to match GA4 first. Nothing was changed.';
  end if;
  v_keep := 'Event data: ' || v_event || '. User-level data: ' || v_user
    || case when v_reset then ', restarting each time you visit.' else '.' end;

  if v_consent = 'banner' then
    v_choice := 'Google Analytics is switched off until you accept analytics cookies. You can refuse, and you can change your choice at any time using “Cookie settings” at the bottom of our website. If you withdraw your consent, Google Analytics stops and its cookies are deleted.';
    v_basis  := 'For website measurement with Google Analytics, we rely on your consent.';
  else
    v_choice := 'Google Analytics starts when you visit our website. You can opt out by blocking or deleting cookies in your browser, or by installing the Google Analytics opt-out browser add-on (https://tools.google.com/dlpage/gaoptout).';
    v_basis  := 'For website measurement with Google Analytics, we rely on our legitimate interest in understanding and improving how our website is used.';
  end if;

  -- Cookie Policy. Edits run from the bottom up so the positions stay correct.
  select data->'body'->'content' into d from public.page_sections
   where id = c_cookie and md5(data::text) = 'ec5ce8f98e7d5cbfc99603ce716ced6c' for update;
  if d is null then raise exception 'Cookie Policy has changed since 2026-12-17. Nothing was changed.'; end if;

  -- 10. Retention
  d := pg_temp.splice(d, 74, 73, pg_temp.p('Google Analytics cookies remain for up to two years unless you delete them sooner. Retention in Google Analytics: ' || v_keep));
  -- 9. International transfers
  d := pg_temp.splice(d, 69, 68, pg_temp.p('Google may process Google Analytics data outside Thailand.'));
  -- 6. Consent
  if v_consent = 'banner' then
    d := pg_temp.splice(d, 54, 54, pg_temp.p(v_choice));
  else
    d := pg_temp.splice(d, 54, 54, pg_temp.p(v_choice), d->54);
  end if;
  -- 5. Purposes
  d := pg_temp.add_child(d, 47, pg_temp.node('listItem', pg_temp.p('Understand how visitors use our website.')));
  -- 4. Third-party services: Google Analytics gets its own entry and leaves the "not yet active" list
  d := pg_temp.splice(d, 42, 43,
    pg_temp.node('paragraph', pg_temp.bold('Google Analytics')),
    pg_temp.p('Provides website measurement. It processes technical and usage information, such as pages viewed, links clicked, browser, device and approximate location.'),
    pg_temp.node('paragraph', pg_temp.txt('Provider information: '), pg_temp.txt('https://policies.google.com/privacy')),
    pg_temp.node('paragraph', pg_temp.bold('Google reCAPTCHA')),
    pg_temp.p('Protects the contact form from spam. It loads on pages that show the contact form and processes technical information and interaction signals.'),
    pg_temp.node('paragraph', pg_temp.txt('Provider information: '), pg_temp.txt('https://policies.google.com/privacy')),
    pg_temp.node('paragraph', pg_temp.bold('Resend')),
    pg_temp.p('Emails contact form enquiries to us. This happens on our server and sets no cookies in your browser.'),
    pg_temp.node('paragraph', pg_temp.txt('Provider information: '), pg_temp.txt('https://resend.com/legal/privacy-policy')),
    d->42,
    pg_temp.p('Google Tag Manager and other third-party integrations will be disclosed in this policy when they are activated in production and their actual processing has been verified.'));
  -- 3.5 Analytics technologies (new)
  d := pg_temp.splice(d, 32, 31,
    pg_temp.node('heading', pg_temp.txt('3.5 Analytics Technologies')),
    pg_temp.p('We use Google Analytics 4 to understand how visitors use our website, such as which pages are viewed, which links and buttons are used, and that an enquiry was sent (never what it says). It sets these cookies:'),
    pg_temp.node('bulletList',
      pg_temp.node('listItem', pg_temp.node('paragraph', pg_temp.code('_ga'), pg_temp.txt(': distinguishes one visitor from another. Lasts up to two years.'))),
      pg_temp.node('listItem', pg_temp.node('paragraph', pg_temp.code('_ga_<ID>'), pg_temp.txt(': keeps track of a visit. Lasts up to two years.')))),
    pg_temp.p('We have switched off Google signals and ad personalisation in our website''s Analytics tag.'));
  -- 3.4 Security verification: reCAPTCHA is live
  d := pg_temp.splice(d, 28, 31,
    pg_temp.p('The contact form uses Google reCAPTCHA v2 (the "I''m not a robot" checkbox) to help prevent spam and abusive submissions.'),
    pg_temp.p('It loads on pages that show the contact form. Google may use cookies or similar technologies to provide this check.'));
  -- 3.2 Browser storage: the saved consent choice
  if v_consent = 'banner' then
    d := pg_temp.splice(d, 23, 22, pg_temp.node('paragraph', pg_temp.txt('The '), pg_temp.code('ktm-analytics-consent'),
      pg_temp.txt(' key stores whether you accepted or rejected analytics cookies, so that we do not ask you on every page.')));
  end if;
  d := jsonb_set(d, '{1,content,8,text}', to_jsonb(' ' || v_today));
  update public.page_sections set data = jsonb_set(data, '{body,content}', d) where id = c_cookie;

  -- Privacy Policy
  select data->'body'->'content' into d from public.page_sections
   where id = c_privacy and md5(data::text) = '14fe603ea1a0a3c875f43e28a4e3ff09' for update;
  if d is null then raise exception 'Privacy Policy has changed since 2026-12-17. Nothing was changed.'; end if;

  -- 11. Retention table
  d := pg_temp.add_child(d, 90, pg_temp.tr('Google Analytics data', v_keep));
  -- 10. International transfers
  d := pg_temp.splice(d, 85, 84, pg_temp.p('Google may process Google Analytics data outside Thailand.'));
  -- 8. Cookies
  d := jsonb_set(d, '{74,content,2}', pg_temp.node('listItem', pg_temp.node('paragraph',
    pg_temp.bold('Security technologies:'), pg_temp.txt(' Google reCAPTCHA protects our contact form and may use cookies or similar technologies. See Section 7.4.'))));
  d := jsonb_set(d, '{74,content,3}', pg_temp.node('listItem', pg_temp.node('paragraph',
    pg_temp.bold('Analytics technologies:'), pg_temp.txt(' Google Analytics uses cookies to measure how our website is used. See Section 7.5.'))));
  -- 7.5 Analytics
  d := pg_temp.splice(d, 64, 66,
    pg_temp.p('We use Google Analytics 4 to understand how visitors use our website, such as which pages are viewed, which links and buttons are used, and that an enquiry was sent (never what it says). It uses cookies and processes technical information such as browser, device and approximate location. We have switched off Google signals and ad personalisation in our website''s Analytics tag.'),
    pg_temp.p(v_choice),
    pg_temp.p('We do not currently use Google Tag Manager.'));
  -- 7.4 Google reCAPTCHA (live)
  d := pg_temp.splice(d, 59, 61,
    pg_temp.p('We use Google reCAPTCHA v2 on our contact form to identify automated or malicious activity.'),
    pg_temp.p('Google processes technical information and interaction signals to assess whether a submission is likely to be automated. When you submit the form, our server sends Google the result of the check and your IP address to verify it.'));
  -- 7.3 Resend (live)
  d := pg_temp.splice(d, 54, 56,
    pg_temp.p('We use Resend to email contact form enquiries to us.'),
    pg_temp.p('Resend processes the information needed to deliver that email: your name, email address, enquiry type, subject and message, and technical delivery information.'));
  -- 5. Legal basis
  d := pg_temp.splice(d, 34, 33, pg_temp.p(v_basis));
  -- 4. Purposes table
  d := pg_temp.add_child(d, 28, pg_temp.tr('Website measurement', 'Understanding which pages and links visitors use, through Google Analytics'));
  d := jsonb_set(d, '{1,content,8,text}', to_jsonb(' ' || v_today));
  update public.page_sections set data = jsonb_set(data, '{body,content}', d) where id = c_privacy;
end $do$;

commit;
