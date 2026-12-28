(() => {
  "use strict";
  const client=window.bmSupabase;
  const $=(id)=>document.getElementById(id);
  const DRAFT_KEY="bm_pending_company_registration_v1";
  function message(text,ok=false){const el=$("message");if(el){el.textContent=text;el.className="form-message"+(ok?" success":"");}}
  function showError(prefix,error){message(prefix+(error&&error.message?error.message:String(error||"Unknown error")));}
  if(!client){message("Setup required: check the Supabase URL and publishable key in js/config.js.");return;}
  const isRecoveryHash=()=>/(?:^|[&#])type=recovery(?:&|$)/i.test(location.hash);
  if(isRecoveryHash()){
    client.auth.getSession().then(({data,error})=>{
      if(error){console.error("Recovery session error:",error);message("The recovery link could not be verified. Request a new recovery email.");return;}
      if(data?.session)location.replace("reset-password.html");
      else message("The recovery link is invalid or expired. Request a new recovery email.");
    });
  }
  client.auth.onAuthStateChange((event,session)=>{
    if(event==="PASSWORD_RECOVERY"&&session&&!location.pathname.endsWith("/reset-password.html"))setTimeout(()=>location.replace("reset-password.html"),0);
  });
  async function submitCompanyRequest(details){
    const {data:userData,error:userError}=await client.auth.getUser();
    if(userError||!userData?.user)throw new Error("Please sign in again before submitting the company request.");
    const {error}=await client.rpc("request_company_registration",{p_name:details.companyName,p_business_type:details.businessType,p_contact_name:details.contactName,p_phone:details.phone});
    if(error)throw error;
    localStorage.removeItem(DRAFT_KEY);
  }
  const resetForm=$("reset-password-form");
  if(resetForm){
    const confirmSession=async()=>{
      const {data,error}=await client.auth.getSession();if(error)throw error;
      if(!data.session){message("No valid recovery session was found. Please request a new password recovery email.");resetForm.querySelector('button[type="submit"]')?.setAttribute("disabled","disabled");return false;}
      return true;
    };
    confirmSession().catch(err=>showError("Could not verify recovery session: ",err));
    resetForm.addEventListener("submit",async e=>{
      e.preventDefault();const password=$("new-password").value,confirm=$("confirm-password").value;
      if(password.length<8){message("Use a password with at least 8 characters.");return;}
      if(password!==confirm){message("The passwords do not match.");return;}
      const button=resetForm.querySelector('button[type="submit"]');if(button)button.disabled=true;message("Updating your password…");
      try{const valid=await confirmSession();if(!valid)return;const {error}=await client.auth.updateUser({password});if(error)throw error;await client.auth.signOut();resetForm.reset();message("Your password has been updated. Please sign in with your new password.",true);setTimeout(()=>{location.href="login.html?password_reset=success";},1400);}
      catch(err){showError("Password could not be updated: ",err);if(button)button.disabled=false;}
    });
  }
  const recoveryForm=$("recovery-form");
  if(recoveryForm)recoveryForm.addEventListener("submit",async e=>{
    e.preventDefault();const email=$("recovery-email").value.trim().toLowerCase();const button=recoveryForm.querySelector('button[type="submit"]');if(button)button.disabled=true;message("Sending recovery email…");
    try{const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo: new URL("reset-password.html", window.location.href).href});if(error)throw error;message("If an account exists for this email, a password recovery email has been sent. Open the newest email only.",true);recoveryForm.reset();}
    catch(err){showError("Could not send recovery email: ",err);}finally{if(button)button.disabled=false;}
  });
  const loginForm=$("login-form");
  if(loginForm){const params=new URLSearchParams(location.search);if(params.get("password_reset")==="success")message("Password updated successfully. Please sign in with your new password.",true);
    loginForm.addEventListener("submit",async e=>{
      e.preventDefault();const button=loginForm.querySelector('button[type="submit"]');if(button)button.disabled=true;message("Signing in…");
      try{const {data,error}=await client.auth.signInWithPassword({email:$("email").value.trim().toLowerCase(),password:$("password").value});if(error)throw error;
        const draftText=localStorage.getItem(DRAFT_KEY);
        if(draftText){try{await submitCompanyRequest(JSON.parse(draftText));location.href="pending-approval.html";return;}catch(err){showError("Signed in, but the company request could not be submitted: ",err);return;}}
        const {data:memberships,error:membershipError}=await client.from("company_users").select("status,company_id,role,companies(name,status)").eq("user_id",data.user.id);
        if(membershipError)throw new Error("Signed in, but workspace access could not be checked: "+membershipError.message);
        const active=(memberships||[]).find(x=>x.status==="active"&&x.companies?.status==="active");
        const pending=(memberships||[]).some(x=>x.status==="pending"||x.companies?.status==="pending");
        const {data:admin,error:adminError}=await client.from("platform_admins").select("user_id").eq("user_id",data.user.id).maybeSingle();
        if(adminError)throw new Error("Signed in, but administrator access could not be checked: "+adminError.message);
        location.href=admin?"super-admin.html":active?"company-dashboard.html":pending?"pending-approval.html":"pending-approval.html";
      }catch(err){showError("",err);if(button)button.disabled=false;}
    });
  }
  const registerForm=$("register-form");
  if(registerForm)registerForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const details={companyName:$("company-name").value.trim(),businessType:$("business-type").value,contactName:$("contact-name").value.trim(),phone:$("phone").value.trim()};
    const email=$("email").value.trim().toLowerCase(),password=$("password").value;const button=registerForm.querySelector('button[type="submit"]');if(button)button.disabled=true;message("Checking your account…");
    try{
      const {data:sessionData,error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
      if(sessionData?.session?.user){await submitCompanyRequest(details);location.href="pending-approval.html";return;}
      localStorage.setItem(DRAFT_KEY,JSON.stringify(details));message("Creating your account…");
      const {data,error}=await client.auth.signUp({email,password,options:{data:{contact_name:details.contactName}}});if(error)throw error;
      if(!data.user){message("Please check your email to confirm your account, then sign in to submit the company request.",true);return;}
      if(!data.session){message("Account created. Confirm your email, then sign in with the same email. Your company request will be submitted automatically.",true);return;}
      await submitCompanyRequest(details);location.href="pending-approval.html";
    }catch(err){showError("Registration failed: ",err);if(button)button.disabled=false;}
  });
  const signout=$("signout");if(signout)signout.addEventListener("click",async()=>{try{await client.auth.signOut();}finally{location.href="login.html";}});
  const pendingName=$("pending-company");
  if(pendingName)client.auth.getUser().then(async({data,error})=>{
    if(error||!data.user){location.href="login.html";return;}
    const {data:rows,error:rowsError}=await client.from("company_users").select("companies(name,status)").eq("user_id",data.user.id);
    if(rowsError){console.error("Could not load pending company:",rowsError);return;}
    if(rows?.length)pendingName.textContent="Company: "+(rows[0].companies?.name||"Registration submitted");
  }).catch(console.error);
})();
