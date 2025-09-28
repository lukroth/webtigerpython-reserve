from abc import ABC, abstractmethod
from .ggtypechecking import register_type


@register_type
class GGNavigationListener(ABC):
    """
    Declarations of the notification method called when the navigation panel is used.
    """

    @abstractmethod
    def started(self):
        """
        Event callback method called when the run button is hit.
        @return true, if the event is consumed, so doRun() will not be called.
        """
        pass

    @abstractmethod
    def paused(self):
        """
        Event callback method called when the pause button is hit.
        @return true, if the event is consumed, so doPause() will not be called.
        """
        pass

    @abstractmethod
    def stepped(self):
        """
        Event callback method called when the step button is hit.
        @return true, if the event is consumed, so doStep() will not be called.
        """
        pass

    @abstractmethod
    def resetted(self):
        """
        Event callback method called when the reset button is hit.
        @return true, if the event is consumed, so doReset() will not be called
        and any registered GGResetListener callback will not be fired
        """
        pass

    @abstractmethod
    def periodChanged(self, simulationPeriod):
        """
        Event callback method called when the simulation period slider is moved.
        @param simulationPeriod the new value of the simulation period
        @return true, if the event is consumed, so setSimulationPeriod() will not be called.
        """
        pass
