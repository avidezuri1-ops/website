(function(){
"use strict";
var shell=document.getElementById("adminShell"),buttons=[].slice.call(document.querySelectorAll("[data-nav]")),views=[].slice.call(document.querySelectorAll("[data-view]"));
var active="overview";
function select(view){
 active=view;
 buttons.forEach(function(button){var on=button.getAttribute("data-nav")===view;button.classList.toggle("active",on);button.setAttribute("aria-current",on?"page":"false")});
 views.forEach(function(section){section.classList.toggle("is-active",section.getAttribute("data-view")===view)});
}
buttons.forEach(function(button){button.addEventListener("click",function(){select(button.getAttribute("data-nav"))})});
document.addEventListener("avz:session",function(event){
 var session=event.detail||{},permissions=session.permissions||[],role=session.role||"",superAdmin=role==="super_admin";
 if(session.must_change_password){shell.classList.remove("authenticated");return}
 shell.classList.add("authenticated");
 var access={
  overview:superAdmin||permissions.includes("orders.read")||permissions.includes("reports.read"),
  orders:superAdmin||permissions.includes("orders.read"),
  products:superAdmin||permissions.includes("products.read")||permissions.includes("products.manage"),
  inventory:superAdmin||permissions.includes("inventory.read")||permissions.includes("inventory.manage"),
  discounts:superAdmin||permissions.includes("discounts.read")||permissions.includes("discounts.manage"),
  customers:superAdmin||permissions.includes("customers.read"),
  team:superAdmin
 };
 buttons.forEach(function(button){button.hidden=!access[button.getAttribute("data-nav")]});
 var first=["overview","orders","products","inventory","discounts","customers","team"].find(function(key){return access[key]});
 select(access[active]?active:(first||"overview"));
});
})();