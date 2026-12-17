// Node 24 在运行项目的 Cocos 模块时，为相对导入补上 .ts 后缀。
const {registerHooks}=require('node:module');
const hook=registerHooks({
    resolve(specifier,ctx,next){
        if(ctx.parentURL?.endsWith('/scripts/Day.ts')&&/^\.\/(Settings|Rumor)$/.test(specifier)){
            return next(specifier+'.ts',ctx);
        }
        return next(specifier,ctx);
    }
});
try {
    module.exports=require('../assets/scripts/Day.ts');
} finally {
    hook.deregister();
}
