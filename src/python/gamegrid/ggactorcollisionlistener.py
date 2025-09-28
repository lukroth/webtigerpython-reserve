from .ggtypechecking import register_type


@register_type
class GGActorCollisionListener:
    """
    Declarations of the notification method called in every simulation cycle.
    """

    def collide(self):
        """
        Event callback method called when actors are colliding.
        The collision is checked in every simulation cycle and the notification
        is called before the actor's act().
        @param actor1 the active actor the checks his collision candidates for possible collisions
        @param actor2 the passive actor that sustain the collision
        @return nb of simulation cycles to wait until collision is rearmed
        """
        pass
