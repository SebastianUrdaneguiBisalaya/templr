"""The ``assets`` resource: upload, list and delete the images used by templates."""

from __future__ import annotations

from uuid import UUID

from pydantic import JsonValue, TypeAdapter

from .._transport import ApiRequest, AsyncTransport, FileUpload, SyncTransport, path_id, query
from ..models import Asset, AssetUpload, Deleted, ImageContentType, Page

_PAGE = TypeAdapter(Page[Asset])
_UPLOAD = TypeAdapter(AssetUpload)
_ASSET = TypeAdapter(Asset)
_DELETED = TypeAdapter(Deleted)


def _list(cursor: str | None, limit: int | None) -> ApiRequest:
    return ApiRequest("GET", "/api/v1/assets", query(cursor=cursor, limit=limit))


def _create_upload(content_type: ImageContentType, size_bytes: int, name: str | None) -> ApiRequest:
    body: dict[str, JsonValue] = {"contentType": content_type, "sizeBytes": size_bytes}
    if name is not None:
        body["name"] = name
    return ApiRequest("POST", "/api/v1/assets", json=body)


def _confirm(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("POST", f"/api/v1/assets/{path_id(asset_id)}/confirm")


def _file_upload(upload: AssetUpload, content: bytes, content_type: ImageContentType) -> FileUpload:
    return FileUpload(upload.upload.url, upload.upload.fields, content, content_type)


def _delete(asset_id: str | UUID) -> ApiRequest:
    return ApiRequest("DELETE", f"/api/v1/assets/{path_id(asset_id)}")


class Assets:
    """Images of the workspace.

    :meth:`upload` uploads an image in one call. It takes three steps, which can
    also be run one by one: :meth:`create_upload`, sending the file to the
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

    def upload(self, content: bytes, *, content_type: ImageContentType, name: str | None = None) -> Asset:
        """Uploads an image: starts the upload, sends the file to the bucket and confirms it.

        Requires a ``write`` API key.

        Args:
            content: The bytes of the image (at most 5 MiB).
            content_type: The image type.
            name: The file name shown in the workspace audit log, e.g. ``logo.png``.

        Returns:
            The confirmed image, with its public URL.

        Raises:
            PayloadTooLargeError: The file is larger than 5 MiB.
            UploadError: The storage bucket rejected the file.
        """
        upload = self.create_upload(content_type=content_type, size_bytes=len(content), name=name)
        self._transport.upload(_file_upload(upload, content, content_type))
        return self.confirm(upload.asset_id)

    def create_upload(self, *, content_type: ImageContentType, size_bytes: int, name: str | None = None) -> AssetUpload:
        """Starts an image upload. Requires a ``write`` API key.

        Send ``upload.upload.fields``, then the file as the last field, as
        ``multipart/form-data`` to ``upload.upload.url`` before ``upload.expires_at``;
        then call :meth:`confirm`.

        Args:
            content_type: The image type.
            size_bytes: The exact size of the file, in bytes (at most 5 MiB).
            name: The file name shown in the workspace audit log (at most 255 characters).
        """
        return self._transport.send(_create_upload(content_type, size_bytes, name), _UPLOAD)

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

    async def upload(self, content: bytes, *, content_type: ImageContentType, name: str | None = None) -> Asset:
        """Uploads an image in one call; see :meth:`Assets.upload`."""
        upload = await self.create_upload(content_type=content_type, size_bytes=len(content), name=name)
        await self._transport.upload(_file_upload(upload, content, content_type))
        return await self.confirm(upload.asset_id)

    async def create_upload(
        self, *, content_type: ImageContentType, size_bytes: int, name: str | None = None
    ) -> AssetUpload:
        """Starts an image upload; see :meth:`Assets.create_upload`."""
        return await self._transport.send(_create_upload(content_type, size_bytes, name), _UPLOAD)

    async def confirm(self, asset_id: str | UUID) -> Asset:
        """Confirms an upload; see :meth:`Assets.confirm`."""
        return await self._transport.send(_confirm(asset_id), _ASSET)

    async def delete(self, asset_id: str | UUID) -> Deleted:
        """Deletes an image; see :meth:`Assets.delete`."""
        return await self._transport.send(_delete(asset_id), _DELETED)
