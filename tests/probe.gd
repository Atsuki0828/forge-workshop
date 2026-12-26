extends SceneTree
func _initialize():
 var b = BoxMesh.new()
 print("Godot BoxMesh triangles ",b.get_faces().size()/3)
 quit()
