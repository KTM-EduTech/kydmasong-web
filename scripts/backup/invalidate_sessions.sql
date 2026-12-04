-- Run as part of every restore (backup.sh restore, and step 4.3 of docs/DISASTER-RECOVERY.md), inside
-- the restore transaction, after the data. Signs everybody out and voids every link or code that was
-- issued before the restore, so nothing issued before a disaster (possibly to an attacker) still works.
--
-- The backup does not contain sessions or tokens in the first place (backup.sh excludes these tables
-- from the dump), so on a new, empty project this finds nothing to delete. It matters when restoring
-- INTO an existing project, whose own tables may still hold sessions and tokens.
--
--   auth.sessions, auth.refresh_tokens, auth.mfa_amr_claims   sign-in sessions and their refresh tokens
--   auth.mfa_challenges                                       unfinished two-factor challenges
--   auth.one_time_tokens, auth.flow_state                     password-reset, confirmation, magic-link
--   auth.saml_relay_states, auth.oauth_authorizations,        and sign-in-in-progress records
--   auth.oauth_client_states
--   token columns of auth.users                               the same single-use tokens, older copy
--
-- Kept: accounts, password hashes, identities, two-factor factors, the audit log, SSO and OAuth set-up.
-- Tables that a given Supabase Auth version does not have are skipped.
-- Explicit deletes, not ON DELETE CASCADE: the restore runs with session_replication_role = replica,
-- which turns cascades off.
do $$
declare
  t text;
begin
  foreach t in array array['sessions', 'refresh_tokens', 'mfa_amr_claims', 'mfa_challenges', 'one_time_tokens',
                           'flow_state', 'saml_relay_states', 'oauth_authorizations', 'oauth_client_states'] loop
    if to_regclass(format('auth.%I', t)) is not null then
      execute format('delete from auth.%I', t);
    end if;
  end loop;
  -- '' rather than NULL: Supabase Auth expects these columns to hold text.
  update auth.users set
    confirmation_token = case when coalesce(confirmation_token, '') <> '' then '' else confirmation_token end,
    recovery_token = case when coalesce(recovery_token, '') <> '' then '' else recovery_token end,
    email_change_token_new = case when coalesce(email_change_token_new, '') <> '' then '' else email_change_token_new end,
    email_change_token_current = case when coalesce(email_change_token_current, '') <> '' then '' else email_change_token_current end,
    reauthentication_token = case when coalesce(reauthentication_token, '') <> '' then '' else reauthentication_token end,
    phone_change_token = case when coalesce(phone_change_token, '') <> '' then '' else phone_change_token end
  where coalesce(confirmation_token, '') <> '' or coalesce(recovery_token, '') <> ''
     or coalesce(email_change_token_new, '') <> '' or coalesce(email_change_token_current, '') <> ''
     or coalesce(reauthentication_token, '') <> '' or coalesce(phone_change_token, '') <> '';
end
$$;
