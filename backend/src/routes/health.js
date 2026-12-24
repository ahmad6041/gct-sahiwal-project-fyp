const router=require('express').Router();const pool=require('../config/db');
router.get('/',async(req,res)=>{await pool.query('SELECT 1');res.json({status:'ok',service:'GCT Sahiwal API',database:'connected',time:new Date().toISOString()});});
module.exports=router;
