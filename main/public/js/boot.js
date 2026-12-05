document.documentElement.classList.add("js");

setTimeout(() => {
  document.getElementById("loading")?.classList.add("is-done");
}, 8000);
