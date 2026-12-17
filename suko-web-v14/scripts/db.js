import fs from 'node:fs';
import {connect,closePool} from '../server/db.js';
const task=process.argv[2];
if(!process.env.SUPPORT_DATABASE_URL)throw Error('Set SUPPORT_DATABASE_URL privately for this command. Local preview never uses a remote DB.');
if(!['setup','inbox'].includes(task))throw Error('Unknown operation');
let db;
try{
  db=await connect();
  if(task==='setup'){
    await db.query('BEGIN');
    await db.query(fs.readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8'));
    await db.query('COMMIT');
    console.log('Support database ready.');
  }else{
    const id=process.argv[3];
    if(id&&!/^[a-f0-9-]{36}$/i.test(id))throw Error('Invalid ticket ID');
    const data=id?await db.query('SELECT ticket_id,submitted_at,status,name,email,subject,message,notification_sent_at FROM suko_website_tickets WHERE ticket_id=$1',[id]):
      await db.query("SELECT ticket_id,submitted_at,status,notification_sent_at FROM suko_website_tickets WHERE status <> 'closed' ORDER BY submitted_at DESC LIMIT 50");
    if(id)console.log(JSON.stringify(data.rows,null,2));else console.table(data.rows);
  }
}catch{
  if(db)await db.query('ROLLBACK').catch(()=>{});
  console.error('Database command failed. Check connectivity, TLS, privileges and the schema.');process.exitCode=1;
}finally{db?.release();await closePool()}
