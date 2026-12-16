import unittest
from sandbox_lan import State, world_change, encoded
class LanFastPath(unittest.TestCase):
    def test_delta_recovery(self):
        state=State("CODE");h=state.login("CODE");g=state.login("CODE")
        def call(session,op,**kw):return state.rpc(session["token"],{"op":op,**kw})
        call(h,"set",path="lobbies/r",value={"host":h["uid"],"phase":"waiting","members":{h["uid"]:{}}})
        path="matches/r/world";base={"epoch":1,"phase":"playing","mapId":"x","wire":"rb1","tick":1,"layout":"A"*100000,"players":{"a":{"m":"old"}}}
        call(h,"set",path=path,value=base)
        def poll(hash=None):return call(g,"poll",subs=[{"id":1,"path":path,"hash":hash,"delta":True}])["changes"]
        first=poll()[0];self.assertEqual(poll(first["hash"]),[])
        call(h,"update",path=path,value={"tick":2,"players/a/m":"new"})
        change=poll(first["hash"])[0];self.assertEqual(change["base"],first["hash"]);self.assertNotIn("layout",change["patch"]);self.assertEqual(first["value"]["players"]["a"]["m"],"old")
        self.assertIn("value",poll(first["hash"])[0])
        self.assertLess(len(encoded(change["patch"])),len(encoded(base)))
if __name__=="__main__":unittest.main()
