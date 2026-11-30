"""The ``assets`` resource: upload, list and delete the images used by templates."""

from __future__ import annotations

from uuid import UUID

from pydantic import TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport, path_id, query
from ..models import Asset, AssetUpload, Deleted, ImageContentType, Page

_PAGE = TypeAdapter(Page[Asset])
_UPLOAD = TypeAdapter(AssetUpload)
_ASSET = TypeAdapter(Asset)
_DELETED = TypeAdapter(Deleted)


def _list(cursor: str | None, limit: int | None) -> ApiRequest:
    return ApiRequest("GET", "/api/v1/assets", query(cursor=cursor, limit=limit))


def _create_upload(content_type: ImageContentType, size_bytes: int) -> ApiRequest:
    return ApiRequest("POST", "/api/v1/assets", json={"contentType": content_type, "sizeBytes": size_bytes})


def _confirm(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("POST", f"/api/v1/assets/{path_id(asset_id)}/confirm")


def _delete(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("DELETE", f"/api/v1/assets/{path_id(asset_id)}")


class Assets:
    """Images of the workspace.

    Uploading takes three steps: :meth:`create_upload`, sending the file to the
    returned presigned URL, then :meth:`confirm`.
    """

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[Asset]:
        """Lists the confirmed images, newest first. Requires a ``read`` or ``write`` API key.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
        """
        return self._transport.send(_list(cursor, limit), _PAGE)

    def create_upload(self, *, content_type: ImageContentType, size_bytes: int) -> AssetUpload:
        """Starts an image upload. Requires a ``write`` API key.

        Send ``upload.upload.fields``, then the file as the last field, as
        ``multipart/form-data`` to ``upload.upload.url`` before ``upload.expires_at``;
        then call :meth:`confirm`.

        Args:
            content_type: The image type.
            size_bytes: The exact size of the file, in bytes (at most 5 MiB).
        """
        return self._transport.send(_create_upload(content_type, size_bytes), _UPLOAD)

    def confirm(self, asset_id: str | UUID) -> Asset:
        """Confirms an upload once the file is uploaded. Confirming twice is harmless. Requires a ``write`` API key.

        Raises:
            ConflictError: The file is not uploaded yet (``upload_missing``).
            NotFoundError: The upload does not exist.
        """
        return self._transport.send(_confirm(asset_id), _ASSET)

    def delete(self, asset_id: str | UUID) -> Deleted:
        """Deletes an image. Templates that use it will show a broken image. Requires a ``write`` API key.

        Raises:
            NotFoundError: The image does not exist.
        """
        return self._transport.send(_delete(asset_id), _DELETED)


class AsyncAssets:
    """Images of the workspace, for :class:`~templr.AsyncTemplr`; see :class:`Assets`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[Asset]:
        """Lists the confirmed images; see :meth:`Assets.list`."""
        return await self._transport.send(_list(cursor, limit), _PAGE)

    async def create_upload(self, *, content_type: ImageContentType, size_bytes: int) -> AssetUpload:
        """Starts an image upload; see :meth:`Assets.create_upload`."""
        return await self._transport.send(_create_upload(content_type, size_bytes), _UPLOAD)

    async def confirm(self, asset_id: str | UUID) -> Asset:
        """Confirms an upload; see :meth:`Assets.confirm`."""
        return await self._transport.send(_confirm(asset_id), _ASSET)

    async def delete(self, asset_id: str | UUID) -> Deleted:
        """Deletes an image; see :meth:`Assets.delete`."""
        return await self._transport.send(_delete(asset_id), _DELETED)
