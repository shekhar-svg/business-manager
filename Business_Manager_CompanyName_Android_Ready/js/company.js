(async()=>{
  const client=window.bmSupabase;
  const msg=document.getElementById("dashboard-message");
  const say=s=>{if(msg)msg.textContent=s;};
  if(!client){say("Business Manager database configuration is missing.");return;}
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user){location.href="login.html";return;}
  document.getElementById("user-email").textContent=user.email||"";
  const {data:rows,error:membershipError}=await client.from("company_users")
    .select("role,status,companies(id,name,status,phone)")
    .eq("user_id",user.id).eq("status","active");
  if(membershipError){say("Could not load your company workspace: "+membershipError.message);return;}
  const row=(rows||[]).find(r=>r.companies?.status==="active");
  if(!row){location.href="pending-approval.html";return;}
  document.getElementById("company-name").textContent=row.companies.name;
  document.getElementById("company-status").textContent=row.role.replaceAll("_"," ");
  say("Your company workspace is active. Your Laptop Register is ready. New company records will be saved in your private workspace; no Dos Electronics records are copied.");
  document.getElementById("signout").addEventListener("click",async()=>{await client.auth.signOut();location.href="login.html";});
})();
