// Local authoring and cloud administration are separate privileges.
export const ADMIN_PATH='roundbox/experimental/v1/admins';
export function editorAccess({local=false,host=false,admin=false,online=false}={}){
 const cloudAdmin=!local&&admin===true&&online===true;
 const editable=local===true||host===true||cloudAdmin;
 return {editable,cloudAdmin,githubAuthoring:editable,role:local?'local':cloudAdmin?'cloud-admin':host?'host':'viewer'};
}
export function readAdminFlag(snapshot){return snapshot?.val()===true}
