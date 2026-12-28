(async function(){
  "use strict";
  const client=window.bmSupabase;
  const status=document.getElementById("tenantBootMessage");
  const say=(s)=>{if(status)status.textContent=s;};
  try{
    if(!client) throw new Error("Business Manager Supabase configuration is missing.");
    const {data:{user},error:userError}=await client.auth.getUser();
    if(userError || !user){ location.replace("login.html"); return; }
    const {data:memberships,error:membershipError}=await client
      .from("company_users")
      .select("company_id,role,status,companies(id,name,status,phone)")
      .eq("user_id",user.id)
      .eq("status","active");
    if(membershipError) throw membershipError;
    const membership=(memberships||[]).find(x=>x.companies?.status==="active");
    if(!membership){ location.replace("pending-approval.html"); return; }
    const company=membership.companies;
    window.bmTenantContext={
      user,
      companyId:membership.company_id,
      companyName:company.name,
      companyPhone:company.phone||"",
      role:membership.role
    };

    // Display the authenticated company's registered name throughout the module.
    const companyName = String(company.name || "Company Workspace").trim();
    const topCompany = document.getElementById("tenantTopCompany");
    const footerCompany = document.getElementById("tenantCompanyFooter");
    if (topCompany) topCompany.textContent = companyName;
    if (footerCompany) footerCompany.textContent = companyName;
    document.title = companyName + " | Laptop Register | Business Manager";

    // Clear only this company's old browser cache, not Supabase auth or any other company.
    const prefix="bmTenant:"+membership.company_id+":";
    const appKeys=[
      "officeLaptopStock_v2","officeLaptopStock_v1","officeLaptopStock",
      "dosElectronicsEmployees_v1","dosElectronicsCouriers_v1","dosElectronicsPayroll_v1",
      "dosElectronicsCustomers_v1","dosElectronicsEmployeeLaptops_v1","dosElectronicsQuotations_v1",
      "dosElectronicsInvoices_v1","dosElectronicsReplacements_v1","dosElectronicsSuppliers_v1",
      "dosElectronicsPurchases_v1","dosElectronicsDeliveryChallans_v1",
      "dosElectronicsUpcomingLaptopDispatch_v1","dosElectronicsExitLaptopCollection_v1"
    ];
    const nativeGet=Storage.prototype.getItem;
    const nativeSet=Storage.prototype.setItem;
    const nativeRemove=Storage.prototype.removeItem;
    for(const key of appKeys) nativeRemove.call(window.localStorage,prefix+key);
    const mapKey=(key)=>{
      const k=String(key);
      return (k.startsWith("dosElectronics")||k.startsWith("officeLaptopStock")) ? prefix+k : k;
    };
    Storage.prototype.getItem=function(key){return nativeGet.call(this,mapKey(key));};
    Storage.prototype.setItem=function(key,value){return nativeSet.call(this,mapKey(key),value);};
    Storage.prototype.removeItem=function(key){return nativeRemove.call(this,mapKey(key));};

    say("Opening "+company.name+" private Laptop Register…");
    const script=document.createElement("script");
    script.src="Dos_Electronics_App_Updated.js";
    script.onload=()=>{if(status)status.remove();};
    script.onerror=()=>say("Laptop Register files could not be loaded. Check that Dos_Electronics_App_Updated.js is in the project root.");
    document.body.appendChild(script);
  }catch(err){
    console.error("Tenant workspace check failed:",err);
    say("Could not verify company access: "+(err.message||String(err)));
  }
})();
