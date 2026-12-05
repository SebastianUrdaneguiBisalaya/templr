"""The ``asset_folders`` resource: the folders that group the images of the workspace."""

from __future__ import annotations

from pydantic import TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport
from ..models import AssetFolder, TemplrModel


class _AssetFolderList(TemplrModel):
    items: list[AssetFolder]


_LIST = TypeAdapter(_AssetFolderList)
_REQUEST = ApiRequest("GET", "/api/v1/asset-folders")


class AssetFolders:
    """Folders of images of the workspace."""

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(self) -> list[AssetFolder]:
        """Lists every folder by name, with how many images each holds. Requires a ``read`` or ``write`` API key."""
        return self._transport.send(_REQUEST, _LIST).items


class AsyncAssetFolders:
    """Folders of images of the workspace, for :class:`~templr.AsyncTemplr`; see :class:`AssetFolders`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(self) -> list[AssetFolder]:
        """Lists every folder; see :meth:`AssetFolders.list`."""
        return (await self._transport.send(_REQUEST, _LIST)).items
