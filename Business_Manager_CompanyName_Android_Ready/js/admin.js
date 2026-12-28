(async()=>{
  const client=window.bmSupabase, body=document.getElementById("requests-body"), notice=document.getElementById("admin-message");
  if(!client){notice.textContent="Configure js/config.js with your new Supabase project credentials.";return;}
  const {data:{user}}=await client.auth.getUser();
  if(!user){location.href="login.html";return;}
  document.getElementById("admin-email").textContent=user.email||"";
  const {data:admin,error:adminError}=await client.from("platform_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(adminError||!admin){notice.textContent="Access denied. This account is not registered as a platform administrator.";body.innerHTML="";return;}
  async function load(){
    notice.textContent="Loading pending company requests…";
    const {data,error}=await client.from("companies").select("id,name,business_type,contact_name,contact_email,created_at,status").eq("status","pending").order("created_at",{ascending:true});
    if(error){notice.textContent="Could not load requests: "+error.message;return;}
    if(!data?.length){notice.textContent="There are no pending company requests.";body.innerHTML='<tr><td colspan="6" class="empty">No pending requests</td></tr>';return;}
    notice.textContent=data.length+" registration request(s) awaiting review.";
    body.innerHTML="";
    data.forEach(c=>{
      const tr=document.createElement("tr");
      [c.name,c.business_type||"—",c.contact_name||"—",c.contact_email||"—",new Date(c.created_at).toLocaleDateString()].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.appendChild(td);});
      const td=document.createElement("td"),button=document.createElement("button");button.className="table-action";button.textContent="Approve";
      button.addEventListener("click",async()=>{button.disabled=true;const {error}=await client.rpc("approve_company_registration",{p_company_id:c.id});if(error){notice.textContent="Approval failed: "+error.message;button.disabled=false;}else{notice.textContent=c.name+" approved.";load();}});
      td.appendChild(button);tr.appendChild(td);body.appendChild(tr);
    });
  }
  await load();
  document.getElementById("signout").addEventListener("click",async()=>{await client.auth.signOut();location.href="login.html";});
})();