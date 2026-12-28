BUSINESS MANAGER — COMPANY-SCOPED LAPTOP REGISTER

WHAT THIS PACKAGE DOES
- Keeps the existing Business Manager Supabase project and company approval workflow.
- Adds the existing Dos Electronics Laptop Register interface as a module inside each approved company workspace.
- Uses public.tenant_app_records, filtered by the signed-in company_id, instead of the old Dos Electronics app_records table.
- Uses the existing Business Manager Supabase Auth session and company_users membership. No second login is required inside Laptop Register.
- Namespaces browser cache by company ID and clears only that company cache at module launch.
- New companies have no tenant_app_records rows, so their Laptop Register starts empty. No Dos Electronics stock/customer/invoice records are copied.
- The original Dos Electronics application and its separate Supabase project are not modified.

INSTALLATION
1. Make a copy of your current Business_Manager_SaaS_Phase1 folder. Do not replace your original Dos Electronics application.
2. Extract this ZIP. Copy the package contents into your Business_Manager_SaaS_Phase1 folder, allowing the updated files to replace same-named Business Manager files.
3. Confirm js/config.js still points to https://qxgbewkouphaeenyvdhk.supabase.co and the existing publishable key. Do not use a service_role key.
4. The existing Phase 1 schema already creates tenant_app_records and its company-scoped RLS policies. Do not rerun SQL or delete database data for this code update.
5. Start the local server as before: npx http-server -p 5501
6. Sign in to Business Manager, approve a company in Super Admin, then sign in as that company's owner and open the Laptop Register card.

IMPORTANT
- A company owner/admin can create and edit records. Other company roles currently receive the legacy employee-level restricted view.
- The existing app stores one JSON array per module in tenant_app_records. Company-level RLS prevents cross-company access, but simultaneous edits by multiple administrators can overwrite one another. For production multi-user concurrent editing, convert modules to row-per-record operations before broad commercial rollout.
- WhatsApp direct-dispatch notifications use the phone number saved on that company's company record; the old Dos Electronics owner number is no longer hard-coded.
- TallyPrime bridge behavior remains local-PC dependent and must be configured separately by each company.
- This is an integration build for testing, not a completed production SaaS security audit.
