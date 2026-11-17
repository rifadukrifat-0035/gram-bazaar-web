-- Synthetic catalog only. Stable names/definitions, never object OIDs or rows.
SELECT jsonb_build_object(
 'tables', (SELECT jsonb_agg(jsonb_build_object(
  'name', c.relname, 'owner', pg_get_userbyid(c.relowner),
  'acl', COALESCE(c.relacl,acldefault('r',c.relowner))::text, 'rls', c.relrowsecurity, 'forceRls', c.relforcerowsecurity,
  'columns', (SELECT jsonb_agg(jsonb_build_object('name',a.attname,
    'type',format_type(a.atttypid,a.atttypmod),'notNull',a.attnotnull,
    'default',pg_get_expr(d.adbin,d.adrelid),'identity',a.attidentity,
    'generated',a.attgenerated) ORDER BY a.attnum)
    FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
    WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),
  'constraints', COALESCE((SELECT jsonb_agg(jsonb_build_object('name',conname,
    'kind',contype,'definition',pg_get_constraintdef(oid),'validated',convalidated)
    ORDER BY conname) FROM pg_constraint WHERE conrelid=c.oid),'[]'::jsonb),
  'indexes', COALESCE((SELECT jsonb_agg(jsonb_build_object('name',ci.relname,
    'definition',pg_get_indexdef(i.indexrelid),'valid',i.indisvalid,'ready',i.indisready)
    ORDER BY ci.relname) FROM pg_index i JOIN pg_class ci ON ci.oid=i.indexrelid
    WHERE i.indrelid=c.oid),'[]'::jsonb),
  'policies', COALESCE((SELECT jsonb_agg(jsonb_build_object('name',polname,
    'command',polcmd,'roles',(SELECT jsonb_agg(CASE WHEN r=0 THEN 'PUBLIC' ELSE pg_get_userbyid(r) END ORDER BY r) FROM unnest(polroles) r),
    'using',pg_get_expr(polqual,polrelid),'check',pg_get_expr(polwithcheck,polrelid)) ORDER BY polname)
    FROM pg_policy WHERE polrelid=c.oid),'[]'::jsonb),
  'triggers', COALESCE((SELECT jsonb_agg(pg_get_triggerdef(oid) ORDER BY tgname)
    FROM pg_trigger WHERE tgrelid=c.oid AND NOT tgisinternal),'[]'::jsonb)
 ) ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind='r'),
 'schema', (SELECT jsonb_build_object('owner',pg_get_userbyid(nspowner),'acl',nspacl::text)
   FROM pg_namespace WHERE nspname='public'),
 'defaultPrivileges', COALESCE((SELECT jsonb_agg(jsonb_build_object('owner',pg_get_userbyid(defaclrole),
   'kind',defaclobjtype,'acl',defaclacl::text) ORDER BY defaclrole,defaclobjtype)
   FROM pg_default_acl WHERE defaclnamespace=(SELECT oid FROM pg_namespace WHERE nspname='public')),'[]'::jsonb),
 'functions', COALESCE((SELECT jsonb_agg(pg_get_functiondef(p.oid) ORDER BY p.proname)
   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'),'[]'::jsonb),
 'extensions', (SELECT jsonb_agg(jsonb_build_object('name',extname,'version',extversion,
   'schema',nspname) ORDER BY extname) FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace)
);
