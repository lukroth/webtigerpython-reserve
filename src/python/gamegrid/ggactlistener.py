from abc import ABC, abstractmethod
from .ggtypechecking import register_type


@register_type
class GGActListener(ABC):
    """
    Declarations of the notification method called in every simulation cycle.
    """

    @abstractmethod
    def act(self):
        """
        Event callback method called in every simulation cycle.
        """
        pass
