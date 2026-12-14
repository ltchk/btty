// Test-process only: jsdom's optional native canvas is not built in the cached
// dependency image. These DOM tests use no canvas APIs; do not modify product deps.
const Module=require('node:module'),original=Module._load;
Module._load=function(name,...args){if(name==='canvas')return {};return original.call(this,name,...args);};
