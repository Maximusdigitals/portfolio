(function(){
  var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var els=[].slice.call(document.querySelectorAll("[data-r]"));
  if(reduce||!("IntersectionObserver" in window)){els.forEach(function(e){e.classList.add("in")});}
  else{
    var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add("in");io.unobserve(en.target)}})},{threshold:.12,rootMargin:"0px 0px -6% 0px"});
    els.forEach(function(e){io.observe(e)});
  }
  var rail=document.querySelector(".rail"),links=[].slice.call(document.querySelectorAll(".rail a")),entries=[].slice.call(document.querySelectorAll(".entry"));
  if(rail&&"IntersectionObserver" in window){
    var vis={};
    var io2=new IntersectionObserver(function(es){es.forEach(function(en){vis[en.target.dataset.i]=en.isIntersecting});
      var on=entries.filter(function(e){return vis[e.dataset.i]});
      rail.classList.toggle("on",on.length>0);
      links.forEach(function(a,i){a.classList.toggle("act",on.length&&on[0]===entries[i])});
    },{rootMargin:"-30% 0px -50% 0px"});
    entries.forEach(function(e){io2.observe(e)});
  }
})();
