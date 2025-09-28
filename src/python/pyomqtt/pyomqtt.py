from runner.runner import defaultrunner

msg_id = 0


def noWhiteSpaceListString(arr: list) -> str:
    load = str('~').join(str(elem) for elem in arr)
    load = str(msg_id) + "[Exec]" + str(len(load)) + '~' + load + '~'
    return load


class RequestError(Exception):
    """Occurs if the sent request is invalid."""

    def __init__(self, message) -> None:
        super().__init__(message)


class Client:
    """MQTT client interface that allows for sending and receiving messages."""

    answer: str
    session: any
    aggragatedRequests: list
    prev: str

    def __init__(self) -> None:
        self.answer = None
        self.aggragatedRequests = []

    def request(self, requestType: int, params: list[any] = [], maxlength: int = 950, batchExec=False) -> str:
        """Sends the request for the device and waits for the answer of the device.

        Args:
            request_type (str): String describing the type of the request.
            params (list[any], optional): List of paramaters needed for the request. Defaults to [].
            maxlength (int): maximal length of the json that can be sent, otherwise throw error.
            batchExec (bool): if exchange is batched or not

        Returns:
            str: Message received as answer to request.
        """
        args = [format(int(requestType), '02x') + str(len(params))]
        args.extend(params)
        if batchExec:
            if len(noWhiteSpaceListString(self.aggragatedRequests + args)) >= maxlength:
                self.flush()
                self.aggragatedRequests = args
                return

            self.aggragatedRequests += args
            return
        elif len(self.aggragatedRequests) != 0:
            self.flush()

        message = noWhiteSpaceListString(args)
        answer = self.reliable_exchange(message)
        return answer

    def flush(self):
        """flushes the pipeline of instructions without return values.
        """
        if len(self.aggragatedRequests) == 0:
            return
        message = noWhiteSpaceListString(self.aggragatedRequests)
        _ = self.reliable_exchange(message, batchExec=True)
        self.aggragatedRequests = []

    def reliable_exchange(self, message: str, batchExec=False):
        """reliably exchanges a messsage for an answer

        Args:
            message (str): message to be sent
            batchExec (bool): if exchange is batched or not

        Returns:
            data (dict): answert dictionary 
        """
        self.prev = message
        answer = defaultrunner.callback(
            "oxocard", type="exchange", message=message, batchExec=batchExec)
        global msg_id
        msg_id = (msg_id + 1) % 10
        return answer
