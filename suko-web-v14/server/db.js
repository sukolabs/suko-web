import pg from 'pg';
let pool;
export function connect(){
  const connectionString=process.env.SUPPORT_DATABASE_URL;
  if(!connectionString)throw Error('Set SUPPORT_DATABASE_URL');
  if(!pool){
    pool=new pg.Pool({connectionString,max:3,connectionTimeoutMillis:4000,idleTimeoutMillis:8000,statement_timeout:6000});
    pool.on('error',()=>console.warn('Support database idle connection closed. Check provider status if this persists.'));
  }
  return pool.connect();
}
export async function closePool(){await pool?.end();pool=undefined}
