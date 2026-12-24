const {ZodError}=require('zod');
module.exports=(schema)=>(req,res,next)=>{try{req.validated=schema.parse({body:req.body,params:req.params,query:req.query});next();}catch(e){if(e instanceof ZodError)return res.status(400).json({error:'Validation failed',details:e.issues.map(x=>({field:x.path.join('.'),message:x.message}))});next(e);}};
